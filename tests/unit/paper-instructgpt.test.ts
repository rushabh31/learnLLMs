import { describe, expect, it } from 'vitest';
import { comparison, objective, pairs, promptLoss, results } from '../../content/papers/instructgpt/model';

describe('InstructGPT worked examples', () => {
  it('uses each unique pair and keeps human ordering', () => {
    expect(pairs(['B', 'A', 'C'])).toEqual([
      ['B', 'A'],
      ['B', 'C'],
      ['A', 'C'],
    ]);
  });

  it('charges the scorer less as the gap grows', () => {
    const costs = [-3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3].map((gap) => comparison(gap, 0).loss);
    for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeLessThan(costs[i - 1]);
    expect(comparison(0, 0).loss).toBeCloseTo(Math.LN2);
    expect(Math.round(100 * comparison(1, 0).chance)).toBe(73);
  });

  it('derives preference from the gap and averages pairs once', () => {
    const value = comparison(2, 1);
    expect(value.chance).toBeCloseTo(0.73105858);
    expect(value.loss).toBeCloseTo(0.31326169);
    expect(comparison(3, 2)).toEqual(value);
    expect(comparison(1, 2).loss).toBeCloseTo(1.31326169);
    expect(promptLoss([2, 1, 0]).average).toBeCloseTo(0.25115046);
  });

  it('uses the model’s chances for both averages', () => {
    const base = objective(0.75, 1, false);
    expect(base.ratios).toEqual([1.5, 0.5]);
    expect(base.weightedLogs[1]).toBeLessThan(0);
    // the text of "The maths, in full" quotes 1.5, 0.131 and 1.369
    expect(base.drift.toFixed(3)).toBe('0.131');
    expect(base.drift).toBeCloseTo(0.13081204);
    expect(base.reward).toBe(1.5);
    expect(base.total.toFixed(3)).toBe('1.369');
    expect(objective(0.75, 1, true).total).toBeCloseTo(1.29987324);
    expect(objective(0.5, 2, false).drift).toBe(0);
    expect(objective(0.1, 0, false).total).toBe(0.2);
    expect(objective(0.9, 2, false).drift).toBeCloseTo(objective(0.1, 2, false).drift);
  });

  it('keeps the published baseline estimates and intervals distinct', () => {
    expect(results.map(({ score, error }) => [score, error])).toEqual([
      [85, 3],
      [71, 4],
    ]);
  });
});
