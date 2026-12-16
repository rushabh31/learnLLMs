/** The numbers the lesson "choose" quotes about beam search, and the formula of "Beam search, exactly". */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { beam } from '@/visuals/recipes';
import { TEN, greedyAgainstBeam, path, trap } from '../../../content/lessons/choose/recipe';

const say = (ids: readonly number[]): string => ids.map((i) => LM.vocab[i]).join(' ');
const at = (width: number, len: number): string[] =>
  beam(trap(), ['the'], width, len).map((b) => `${say(b.ids)} ${(b.p * 100).toFixed(1)}`);

describe('the model taught ten sentences', () => {
  it('has ten sentences, four of them about the dog', () => {
    expect(TEN).toHaveLength(10);
    expect(TEN.filter((s) => s.includes('dog'))).toHaveLength(4);
  });

  it('keeps one sentence: cat all the way, to 19.7%', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => at(1, n))).toEqual([
      ['cat 60.0'],
      ['cat sat 30.1'],
      ['cat sat on 30.1'],
      ['cat sat on the 30.1'],
      ['cat sat on the mat 19.7'],
      ['cat sat on the mat . 19.7'],
    ]);
  });

  it('keeps two sentences: dog takes the lead at the second word and ends at 40%', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => at(2, n))).toEqual([
      ['cat 60.0', 'dog 40.0'],
      ['dog ate 40.0', 'cat sat 30.1'],
      ['dog ate the 40.0', 'cat sat on 30.1'],
      ['dog ate the bone 40.0', 'cat sat on the 30.1'],
      ['dog ate the bone . 40.0', 'cat sat on the mat 19.7'],
      ['dog ate the bone . 40.0', 'cat sat on the mat . 19.7'],
    ]);
  });

  it('draws the same two paths the beam keeps', () => {
    for (const [width, first] of [
      [1, 'cat'],
      [2, 'dog'],
    ] as const) {
      const best = beam(trap(), ['the'], width)[0];
      const nodes = path(first);
      expect(nodes.map((n) => n.w).join(' ')).toBe(say(best.ids));
      expect(nodes[nodes.length - 1].p).toBeCloseTo(best.p, 12);
    }
    expect(path('dog')[0].p * 100).toBeCloseTo(40, 0);
    expect(path('dog').at(-1)!.p / path('cat').at(-1)!.p).toBeCloseTo(2, 1);
  });

  it('width 1 writes what greedy writing writes', () => {
    expect(beam(trap(), ['the'], 1)[0].ids).toEqual(trap().write(['the'], LM.T, { greedy: true, stop: true }));
  });

  it('gives the chances the figure names along the way', () => {
    const t = (ctx: string, n: number): string[] => LM.top(trap().next(ctx), n).map((x) => `${x.w} ${(x.p * 100).toFixed(1)}`);
    expect(t('the cat', 3)).toEqual(['sat 50.2', 'slept 33.2', 'lay 16.6']);
    expect(t('the cat sat on the', 2)).toEqual(['mat 65.4', 'sofa 34.6']);
  });
});

describe('beam search, exactly', () => {
  const m = trap();
  const chance = (ctx: string, w: string): number => m.next(ctx)[LM.id[w]];
  const cat = [chance('the', 'cat'), chance('the cat', 'sat'), chance('the cat sat on the', 'mat')];

  it('the chance of the sentence is the product of its steps', () => {
    expect(cat.map((p) => p.toFixed(3))).toEqual(['0.600', '0.502', '0.654']);
    expect((0.6 * 0.502 * 0.654 * 100).toFixed(1)).toBe('19.7');
  });

  it('the scores are the sums of the logs: −1.62 and −0.92', () => {
    const score = (first: string): number => Math.log(path(first).at(-1)!.p);
    expect((Math.log(0.6) + Math.log(0.502) + Math.log(0.654)).toFixed(2)).toBe('-1.62');
    expect(score('cat')).toBeCloseTo(-1.62, 1);
    expect(score('dog').toFixed(2)).toBe('-0.92');
    expect(Math.log(cat[0]).toFixed(2)).toBe('-0.51');
  });
});

describe('on the shipped model', () => {
  // the lesson's text quotes this number
  it('greedy and a beam of 3 write the same from all 231 ways a library sentence can begin', () => {
    expect(greedyAgainstBeam()).toEqual({ starts: 231, differ: [] });
  });
});
