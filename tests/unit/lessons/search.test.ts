/** The numbers the lesson "search" quotes about our model, and the formulas of its deeper sections. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import * as S from '../../../content/lessons/search/recipe';

const pc = (x: number): number => Math.round(x * 100);

describe('the vote', () => {
  it('starts from mat 37%, sofa 21%, chair 13%, floor 13%', () => {
    expect(
      LM.top(S.careless(), 4)
        .map((t) => `${t.w} ${pc(t.p)}`)
        .join(', '),
    ).toBe('mat 37, sofa 21, chair 13, floor 13');
  });

  it('is won by the most common answer, and a tie by the one that got there first', () => {
    expect(S.winner([5, 7, 7])).toBe(7);
    expect(S.winner([5, 7, 9])).toBe(5);
    expect(S.winner([5, 7, 7, 5])).toBe(7);
  });

  it('is right more often with more answers', { timeout: 20_000 }, () => {
    expect(S.VOTE.sizes.map((n) => pc(S.matWins(n)))).toEqual([37, 43, 61, 87]);
  });
});

describe('the checker', () => {
  it('passes library sentences and nothing else', () => {
    expect(S.passes('the cat sat on the mat .')).toBe(true);
    expect(S.passes('the sat slept on the grass .')).toBe(false);
  });

  it('passes one wild sentence 71% of the time, exactly and over 3,000 tries', { timeout: 20_000 }, () => {
    expect(pc(S.passRate())).toBe(71);
    const r = LM.rng(S.WILD.seed);
    let ok = 0;
    for (let k = 0; k < 3000; k++) if (S.passes(S.write(r))) ok++;
    expect(Math.abs(ok / 3000 - S.passRate())).toBeLessThan(0.02);
  });

  it('keeps a real sentence as often as the formula says, for 1, 2 and 4 tries', { timeout: 20_000 }, () => {
    const r = LM.rng(S.WILD.seed);
    for (const n of [1, 2, 4]) {
      let ok = 0;
      for (let k = 0; k < 1500; k++) if (S.passes(S.attempt(n, r).at(-1)!)) ok++;
      expect(Math.abs(ok / 1500 - S.anyOf(S.passRate(), n))).toBeLessThan(0.02);
    }
  });

  it('stops at the first sentence that passes', () => {
    const r = LM.rng(3);
    for (let k = 0; k < 200; k++) {
      const tries = S.attempt(8, r);
      expect(tries.slice(0, -1).some(S.passes)).toBe(false);
    }
  });

  it('leaves the shipped model alone', () => {
    const before = Array.from(model().w);
    S.attempt(4, LM.rng(1));
    expect(Array.from(model().w)).toEqual(before);
  });
});

describe('the maths, gently and in full', () => {
  it('1 − ( 1 − p )ⁿ: 71%, 92% and 99%', () => {
    expect([1, 2, 4].map((n) => pc(S.anyOf(0.71, n)))).toEqual([71, 92, 99]);
    expect(S.anyOf(0.71, 2)).toBeCloseTo(0.71 + 0.29 * 0.71, 12);
  });

  it('try n gains p × ( 1 − p )ⁿ⁻¹: 21 points, then 6, then 1.7', () => {
    expect(S.gain(0.71, 2)).toBeCloseTo(0.2059, 4);
    expect(S.gain(0.71, 3)).toBeCloseTo(0.0597, 4);
    expect(S.gain(0.71, 4)).toBeCloseTo(0.0173, 4);
    expect(S.anyOf(0.71, 4)).toBeCloseTo(
      [1, 2, 3, 4].reduce((s, n) => s + S.gain(0.71, n), 0),
      12,
    );
  });

  it('a checker that passes a wrong answer one time in ten caps the right share at 96%', () => {
    expect(S.rightOfKept(0.71, 1, 0.1).toFixed(3)).toBe('0.961');
    expect(pc(S.withChecker(0.71, 1, 0.1, 16).right)).toBe(96);
  });

  it('the two curves match a count over every way two tries can go', () => {
    const [p, t, f] = [0.71, 1, 0.1];
    const outcomes = [
      { chance: p * t, kept: true, right: true },
      { chance: (1 - p) * f, kept: true, right: false },
      { chance: 1 - p * t - (1 - p) * f, kept: false, right: false },
    ];
    let kept = 0;
    let right = 0;
    for (const a of outcomes)
      for (const b of outcomes) {
        const first = a.kept ? a : b;
        if (first.kept) kept += a.chance * b.chance;
        if (first.kept && first.right) right += a.chance * b.chance;
      }
    expect(S.withChecker(p, t, f, 2).kept).toBeCloseTo(kept, 12);
    expect(S.withChecker(p, t, f, 2).right).toBeCloseTo(right, 12);
  });

  it('with a perfect checker the two curves are the same', () => {
    for (let n = 1; n <= 16; n++) {
      const c = S.withChecker(S.passRate(), 1, 0, n);
      expect(c.right).toBeCloseTo(c.kept, 12);
    }
  });
});
