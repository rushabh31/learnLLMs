/** The numbers the lesson "judges" quotes about our model, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { EACH, K, crowd, expected, fresh, judges, marks, record, se, vote } from '../../../content/lessons/judges/recipe';

describe('ratings', () => {
  it('move 16 points between equals, 7.7 for an expected win by 200 and 24.3 for the upset', () => {
    expect(K).toBe(32);
    expect(vote([1000, 1000], 0, 1)).toBe(16);
    expect(vote([1200, 1000], 0, 1).toFixed(1)).toBe('7.7');
    expect(vote([1200, 1000], 1, 0).toFixed(1)).toBe('24.3');
  });

  it('expect 50% between equals, 76% at a lead of 200 and 57.1% at a lead of 50', () => {
    expect(expected(1000, 1000)).toBe(0.5);
    expect((expected(1200, 1000) * 100).toFixed(0)).toBe('76');
    expect((expected(1050, 1000) * 100).toFixed(1)).toBe('57.1');
  });

  it('expected = 1 / ( 1 + 10^gap ) with gap = ( R_B − R_A ) / 400, and the update is K × ( result − expected )', () => {
    const [a, b] = [1130, 940];
    const gap = (b - a) / 400;
    const e = 1 / (1 + 10 ** gap);
    expect(expected(a, b)).toBeCloseTo(e, 12);
    const won = [a, b];
    vote(won, 0, 1);
    expect(won[0]).toBeCloseTo(a + 32 * (1 - e), 10);
    const lost = [a, b];
    vote(lost, 1, 0);
    expect(lost[0]).toBeCloseTo(a + 32 * (0 - e), 10);
  });

  it('always add up to 3,000', () => {
    const t = fresh();
    const r = LM.rng(9);
    for (let v = 0; v < 500; v++) {
      const w = Math.floor(r() * 3);
      record(t, w, (w + 1 + Math.floor(r() * 2)) % 3);
      expect(t.ratings.reduce((x, y) => x + y)).toBeCloseTo(3000, 8);
    }
  });

  it('depend on the order the same votes arrive in', () => {
    const play = (votes: [number, number][]): number[] => {
      const t = fresh();
      for (const [w, l] of votes) record(t, w, l);
      return t.ratings;
    };
    const votes: [number, number][] = [
      [0, 1],
      [0, 1],
      [1, 0],
      [1, 2],
    ];
    expect(play(votes)).not.toEqual(play([...votes].reverse()));
  });
});

describe('the stand-in crowd, seed 1', () => {
  it.each([
    [12, ['1087', '993', '921']],
    [30, ['1103', '1046', '851']],
    [300, ['1180', '983', '837']],
  ])('after %i votes', { timeout: 30_000 }, (votes, ratings) => {
    expect(crowd(votes).ratings.map((x) => x.toFixed(0))).toEqual(ratings);
  });
});

describe('the two judges', () => {
  it('each finished all 20 sentences', { timeout: 30_000 }, () => {
    for (const set of judges().wrote) {
      expect(set).toHaveLength(EACH);
      expect(set.every((s) => s[s.length - 1] === 0)).toBe(true);
    }
  });

  it('each mark their own sentences far higher', { timeout: 30_000 }, () => {
    const m = marks();
    expect(m.map((row) => row.map((x) => x.toFixed(2)))).toEqual([
      ['0.51', '0.04'],
      ['0.05', '0.64'],
    ]);
    expect(m[0][0]).toBeGreaterThan(m[0][1]);
    expect(m[1][1]).toBeGreaterThan(m[1][0]);
    expect((m[0][0] - m[0][1]).toFixed(2)).toBe('0.47');
  });
});

describe('the maths, in full', () => {
  it('SE = √( p × ( 1 − p ) / n ): 3.5 points at 57.1% on 200 votes', () => {
    const p = expected(1050, 1000);
    expect(p.toFixed(3)).toBe('0.571');
    expect(se(p, 200)).toBeCloseTo(Math.sqrt((p * (1 - p)) / 200), 12);
    expect(se(p, 200).toFixed(3)).toBe('0.035');
    expect(p - 2 * se(p, 200)).toBeGreaterThan(0.5);
    expect(p - 2 * se(p, 100)).toBeLessThan(0.5);
  });

  it('loss = − Σ ln P( win ) is lowest, for one pair, at the gap that matches the votes', () => {
    const [won, lost] = [57, 43];
    const loss = (g: number): number => -(won * Math.log(expected(1000 + g, 1000)) + lost * Math.log(expected(1000, 1000 + g)));
    const gaps = Array.from({ length: 201 }, (_, i) => i - 100);
    const best = gaps.reduce((a, b) => (loss(b) < loss(a) ? b : a));
    expect(best).toBe(Math.round(400 * Math.log10(won / lost)));
  });
});
