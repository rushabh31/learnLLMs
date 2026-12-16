/** The numbers the lesson "tokens" quotes, and the gluing rule of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { PIECES, cut, cutText, pieces } from '../../../content/lessons/tokens/recipe';

const run = pieces();
const SENT = 'the cat sat on the mat .';
const tokens = (k: number): number => SENT.split(' ').reduce((n, w) => n + cut(w, k).length, 0);

describe('gluing our library', () => {
  it('starts from 23 letters and marks, and 35 distinct words', () => {
    expect(run.letters).toBe(23);
    expect(run.words).toBe(35);
  });

  it('glues t + h first, and these five next, with these counts', () => {
    expect(run.stages.slice(0, 6).map((s) => s.pairs[0])).toEqual([
      ['t', 'h', 641],
      ['th', 'e', 641],
      ['o', 'n', 279],
      ['a', 't', 248],
      ['i', 'r', 120],
      ['l', 'e', 105],
    ]);
  });

  it('counts a pair as Σ over words of f × m, and takes the first seen on a tie', () => {
    const uses = new Map<string, number>();
    for (const s of LM.library()) for (const w of s.split(' ')) uses.set(w, (uses.get(w) ?? 0) + 1);
    let sum = 0;
    for (const [w, f] of uses) sum += f * (w.split('th').length - 1);
    expect(sum).toBe(641);
    const tied = run.stages[0].pairs.filter((p) => p[2] === 641);
    expect(tied.length).toBeGreaterThan(1);
    expect(tied[0]).toEqual(['t', 'h', 641]);
  });

  it('follows every th in the library with an e', () => {
    for (const s of LM.library()) expect(s).not.toMatch(/th(?!e)/);
  });

  it('makes every word one piece after exactly 74 steps', () => {
    expect(run.stages).toHaveLength(75);
    expect(run.stages[74].whole).toBe(35);
    expect(run.stages[73].whole).toBeLessThan(35);
    expect(run.stages[74].pairs).toEqual([]);
    for (const s of LM.library()) for (const w of s.split(' ')) expect(cut(w, 74)).toEqual([w]);
  });

  it('cuts our sentence into 18, 10, 7 and 7 tokens at 0, 5, 20 and 40 steps, and into 7 first at step 17', () => {
    expect([0, 5, 20, 40].map(tokens)).toEqual([18, 10, 7, 7]);
    expect(tokens(16)).toBeGreaterThan(7);
    expect(tokens(17)).toBe(7);
  });
});

describe('cutting new words', () => {
  it('cuts seabird and catnap as the figure says', () => {
    expect(cut('seabird', 0)).toEqual(['s', 'e', 'a', 'b', 'i', 'r', 'd']);
    expect(cut('seabird', PIECES)).toEqual(['s', 'e', 'a', 'bird']);
    expect(cut('catnap', PIECES)).toEqual(['cat', 'n', 'a', 'p']);
  });

  it('builds bird in steps 5, 37 and 38', () => {
    const next = (step: number): string => run.stages[step - 1].pairs[0].slice(0, 2).join(' + ');
    expect([5, 37, 38].map(next)).toEqual(['i + r', 'b + ir', 'bir + d']);
  });

  it('cannot write seabird or catnap with the model’s own dictionary', () => {
    expect(cutText('seabird', 'words')).toEqual({ words: [null], dictionary: LM.V });
    expect(cutText('catnap', 'words').words).toEqual([null]);
    expect(cutText(SENT, 'words').words.every(Boolean)).toBe(true);
  });

  it('has dictionaries of 23 and 63 for letters and pieces', () => {
    expect(cutText(SENT, 'letters').dictionary).toBe(23);
    expect(cutText(SENT, 'pieces').dictionary).toBe(63);
  });
});
