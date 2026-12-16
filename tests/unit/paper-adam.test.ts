import { describe, expect, it } from 'vitest';
import { relativeTime, trace } from '../../content/papers/adam/model';

describe('Adam teaching trace', () => {
  it('uses the epsilon outside the root and moves against the slope', () => {
    const [positive] = trace([2]);
    expect(positive.signed).toBe(1);
    expect(positive.squares).toBe(2);
    expect(positive.direction).toBe(2);
    expect(positive.sizeSquared).toBe(4);
    expect(positive.denominator).toBe(2.00000001);
    expect(positive.position).toBeCloseTo(4.9, 8);
    expect(trace([-2])[0].position).toBeCloseTo(5.1, 8);
    expect(trace([0])[0].position).toBe(5);
  });

  it('reduces the signed average under reversal', () => {
    const frame = trace([2, -2, 2])[1];
    expect(frame.signed).toBe(-0.5);
    expect(frame.squares).toBe(3);
    expect(frame.filled).toBe(0.75);
    expect(frame.direction).toBe(-2 / 3);
    expect(frame.sizeSquared).toBe(4);
    expect(frame.amount).toBeCloseTo(-1 / 30, 8);
  });

  it('removes the empty weight for both retention settings', () => {
    const frames = trace([2, 2, 2]);
    expect(frames.map((x) => x.empty)).toEqual([0.5, 0.25, 0.125]);
    expect(frames.map((x) => x.signed)).toEqual([1, 1.5, 1.75]);
    expect(trace([2, 2, 2], 0.75)[2]).toMatchObject({ empty: 0.421875, direction: 2, sizeSquared: 4 });
    expect(relativeTime(3)).toEqual({ adam: 3, low: 15, high: 30 });
  });
});
