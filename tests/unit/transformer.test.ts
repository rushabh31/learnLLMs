import { describe, expect, it } from 'vitest';
import { bridge, german, heads, keysFor, logits, prefix, softmax } from '../../content/papers/attention-is-all-you-need/architecture-data';

describe('translation illustration', () => {
  it('adds each head and bridge row to 100 percent', () => {
    for (const row of [...heads.flat(), bridge]) expect(row.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('pairs each shifted prefix with its next target', () => {
    expect(german.map((choice, i) => [...prefix(i), choice])).toEqual([
      ['start', 'Die'],
      ['start', 'Die', 'Katze'],
      ['start', 'Die', 'Katze', 'schläft'],
      ['start', 'Die', 'Katze', 'schläft', 'stop'],
    ]);
    expect(prefix(4)).toEqual(prefix(3));
    expect(german.map((_, i) => keysFor(i, 4))).toEqual([
      [true, false, false, false],
      [true, true, false, false],
      [true, true, true, false],
      [true, true, true, true],
    ]);
  });
  it('computes the miniature vocabulary shares', () => {
    [0.7, 0.2, 0.1].forEach((share, i) => expect(softmax(logits)[i]).toBeCloseTo(share));
    expect(softmax([0, -Infinity])).toEqual([1, 0]);
  });
});
