/** The training and reading recipes that several lessons share. */
import { describe, expect, it } from 'vitest';
import * as LM from '../../src/model/engine';
import { W } from '../../src/model/weights';
import { beam, grade, lastOnly, placeExam, pushWord, tune } from '../../src/visuals/recipes';

const M = LM.Model.from(W);
const CAT = 'the cat sat on the';
const say = (ids: readonly number[]): string => ids.map((i) => LM.vocab[i]).join(' ');

describe('tune', () => {
  it('returns a trained copy and leaves the base unchanged', () => {
    const before = Float64Array.from(M.w);
    const m = tune(M, LM.shipLibrary(), { steps: 5, lr: 0.01 });
    expect(M.w).toEqual(before);
    expect(m.w).not.toEqual(before);
  });

  it('in lora mode adds a plug-in and moves only the plug-in', () => {
    const m = tune(M, LM.shipLibrary(), { steps: 5, lr: 0.03, mode: 'lora', rank: 3 });
    expect(m.lora?.r).toBe(3);
    expect(M.lora).toBeNull();
    expect(m.w).toEqual(M.w);
  });
});

describe('pushWord', () => {
  it('marks only the last position', () => {
    expect(lastOnly([0, 1, 2, 9])).toEqual([0, 0, 0, 1]);
  });

  it('adds scale × the slope of −ln P(word), checked against a finite difference of ln P', () => {
    const g = new Float64Array(M.n);
    const scale = 0.7;
    const word = LM.id.sofa;
    pushWord(M, CAT, word, scale, g);
    const m = M.clone();
    const lnP = (): number => Math.log(m.next(CAT)[word]);
    const e = 1e-5;
    for (const k of Object.keys(M.off) as LM.PartName[])
      for (const i of [M.off[k], M.off[k] + Math.floor(M.sz[k] / 2), M.off[k] + M.sz[k] - 1]) {
        const was = m.w[i];
        m.w[i] = was + e;
        const up = lnP();
        m.w[i] = was - e;
        const down = lnP();
        m.w[i] = was;
        expect(Math.abs(g[i] + (scale * (up - down)) / (2 * e)), `${k}[${i - M.off[k]}]`).toBeLessThan(1e-5);
      }
  });

  it('a positive scale makes the word more likely after a descent step, a negative one less', () => {
    const word = LM.id.sofa;
    for (const scale of [1, -1]) {
      const m = M.clone();
      const g = new Float64Array(m.n);
      pushWord(m, CAT, word, scale, g);
      for (let i = 0; i < m.n; i++) m.w[i] -= 0.01 * g[i];
      expect(Math.sign(m.next(CAT)[word] - M.next(CAT)[word])).toBe(scale);
    }
  });
});

describe('beam', () => {
  it('width 1 is greedy', () => {
    const [b] = beam(M, 'the cat', 1);
    expect(say(b.ids)).toBe('sat on the mat .');
    expect((100 * b.p).toFixed(1)).toBe('14.5');
    expect(b.ids).toEqual(M.write('the cat', LM.T, { greedy: true, stop: true }));
  });

  it('keeps up to width continuations, best first', () => {
    const out = beam(M, 'the cat', 3);
    expect(out).toHaveLength(3);
    expect([...out].sort((a, b) => b.p - a.p)).toEqual(out);
  });

  // the lesson Choosing a word quotes this
  it('on the shipped model, greedy and width 3 agree for every start in the library', () => {
    const starts = new Set<string>();
    for (const s of LM.library()) {
      const w = s.split(' ');
      for (let t = 1; t < w.length; t++) starts.add(w.slice(0, t).join(' '));
    }
    expect(starts.size).toBe(231);
    const differ = [...starts].filter((s) => say(beam(M, s, 1)[0].ids) !== say(beam(M, s, 3)[0].ids));
    expect(differ).toEqual([]);
  });
});

describe('placeExam', () => {
  it('has 21 questions with the library’s most common place as the answer', () => {
    expect(placeExam).toHaveLength(21);
    expect(placeExam.find((q) => q.ctx === CAT)).toEqual({ ctx: CAT, answer: 'mat', who: 'cat' });
    expect(placeExam.find((q) => q.who === 'bird')?.answer).toBe('roof');
  });

  it('the shipped model answers all of them', () => {
    expect(grade(M, placeExam).filter(Boolean)).toHaveLength(21);
  });
});
