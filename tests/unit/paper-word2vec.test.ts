import { describe, expect, it } from 'vitest';
import { analogy, direction, goal, mean, neighbors, offset, results, sentence, vector } from '../../content/papers/word2vec/model';

describe('word2vec teaching examples', () => {
  it('counts repeated positions and averages signed lanes independently of order', () => {
    const rows = (radius: number, cat = 4) => neighbors(radius).map((i) => vector(sentence[i], cat));
    expect(neighbors(1)).toEqual([1, 3]);
    expect(neighbors(2)).toEqual([0, 1, 3, 4]);
    expect(mean(rows(1))).toEqual([2, 3]);
    expect(mean(rows(2).reverse())).toEqual([2, 2]);
    expect(mean(rows(1, -4))).toEqual([-2, 3]);
  });

  it('moves an offset and compares directions despite different lengths', () => {
    expect(offset(3)).toEqual([0, 2]);
    expect(goal(3)).toEqual([3, 3]);
    const d = direction(goal(3), analogy.smallest);
    expect(d.products).toEqual([6, 6]);
    expect([d.aArea, d.bArea]).toEqual([18, 8]);
    expect(d.denominator).toBeCloseTo(12);
    expect(d.score).toBeCloseTo(1);
    expect(direction(goal(2), analogy.smaller).score).toBeGreaterThan(direction(goal(2), analogy.smallest).score);
  });

  it('computes the signed percentage point differences', () => {
    expect(results.Meaning[1] - results.Meaning[0]).toBe(31);
    expect(results.Grammar[1] - results.Grammar[0]).toBe(-5);
  });
});
