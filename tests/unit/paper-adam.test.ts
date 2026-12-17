import { describe, expect, it } from 'vitest';
import { averages, filled, inWords, race, trace, verdict } from '../../content/papers/adam/model';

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
});

describe('the four cases of the storyboard', () => {
  it('takes a full step when the slopes agree', () => {
    const { average, size, step } = averages([1, 1, 1, 1]);
    expect(average).toBeCloseTo(1, 9);
    expect(size).toBeCloseTo(1, 9);
    expect(inWords(step)).toBe('a full step');
  });

  it('takes about a twentieth of a step when they flip', () => {
    const { average, size, step } = averages([1, -1, 1, -1]);
    expect(size).toBeCloseTo(1, 9);
    expect(average).toBeCloseTo(-0.0181 / 0.3439, 9);
    expect(inWords(step)).toBe('about a twentieth of a step');
  });

  it('takes the same step for slopes three times as large', () => {
    const small = averages([1, 1, 1, 1]);
    const huge = averages([3, 3, 3, 3]);
    expect(huge.average).toBeCloseTo(3 * small.average, 9);
    expect(huge.size).toBeCloseTo(3 * small.size, 9);
    expect(huge.step).toBeCloseTo(small.step, 7);
  });

  it('starts the running average too low by the share it has not filled', () => {
    expect(filled(1)).toBeCloseTo(0.1, 12);
    expect(filled(5)).toBeCloseTo(0.40951, 12);
  });
});

describe('the race on the course model', () => {
  // Only the sensible step size is pinned. At 0.2 Adam's run is unstable and its outcome differs between machines.
  it('leaves Adam much less wrong than plain steps at the default step size', () => {
    const r = race(0.02);
    while (!r.step());
    const { plain, adam } = r.wrong;
    expect(plain).toHaveLength(9);
    expect(adam).toHaveLength(9);
    expect(adam[0]).toBe(plain[0]);
    expect(adam[8]).toBeLessThan(0.8);
    expect(plain[8]).toBeGreaterThan(1.1);
    // "gets there many times sooner"
    expect(adam[1]).toBeLessThan(plain[8]);
  }, 60_000);

  it('words the result from whichever copy ended less wrong', () => {
    const better = verdict({ plain: [4, 2, 1.25], adam: [4, 0.95, 0.71] });
    expect(better).toContain('<b>1.25</b>');
    expect(better).toContain('<b>0.71</b>');
    expect(better).toContain('by nudge <b>25</b>');
    expect(verdict({ plain: [4, 1.4, 0.8], adam: [4, 14, 20] })).toContain('far too big for Adam');
    expect(verdict({ plain: [4, 1.4, 0.8], adam: [4, 14, NaN] })).toContain('far too big for Adam');
    expect(verdict({ plain: [4, 9, NaN], adam: [4, 14, NaN] })).toContain('too big for both');
  });
});
