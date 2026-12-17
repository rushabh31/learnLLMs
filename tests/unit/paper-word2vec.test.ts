import { describe, expect, it } from 'vitest';
import { direction, landing, map, nearest, results } from '../../content/papers/word2vec/model';
import * as LM from '../../src/model/engine';
import { W } from '../../src/model/weights';

describe('word2vec: nearest neighbours in the course model', () => {
  const M = LM.Model.from(W);
  it.each([
    ['cat', 'kitten'],
    ['dog', 'puppy'],
    ['mat', 'rug'],
    ['fish', 'bone'],
  ])('%s is closest to %s', (word, friend) => {
    const [[top, score]] = nearest(M, word);
    expect(top).toBe(friend);
    expect(score).toBeGreaterThan(0.8);
  });

  it('sat is closest to slept or lay, which are about level', () => {
    const [first, second] = nearest(M, 'sat');
    expect([first[0], second[0]].sort()).toEqual(['lay', 'slept']);
    expect(first[1]).toBeGreaterThan(0.8);
    expect(first[1] - second[1]).toBeLessThan(0.01);
  });

  it('gives three other words, best first', () => {
    const top = nearest(M, 'cat');
    expect(top).toHaveLength(3);
    expect(top.map(([w]) => w)).not.toContain('cat');
    expect(top.map(([, s]) => s)).toEqual(top.map(([, s]) => s).sort((a, b) => b - a));
  });
});

describe('word2vec: the invented map and the published scores', () => {
  it('the step from big to biggest, taken from small, lands on smallest', () => {
    expect(landing).toEqual(map.smallest);
    const same = direction(landing, map.smallest);
    expect(same.products).toEqual([9, 9]);
    expect(same.dot).toBe(18);
    expect(same.lengths).toBeCloseTo(18);
    expect(same.score).toBeCloseTo(1);
  });

  it('the other word points a different way', () => {
    const other = direction(landing, map.smaller);
    expect(other.dot).toBe(13.5);
    expect(other.lengths.toFixed(2)).toBe('14.23');
    expect(other.score.toFixed(3)).toBe('0.949');
  });

  it('computes the gaps the In full caption states', () => {
    expect(results.meaning[1] - results.meaning[0]).toBe(31);
    expect(results.grammar[0] - results.grammar[1]).toBe(5);
  });
});
