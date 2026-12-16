/** The numbers the lesson "prefer" quotes about its scorer, and the nudge its advanced section describes. */
import { describe, expect, it } from 'vitest';
import { HELD, STEP, STYLES, VOTES, beats, fit, nudge, upsets } from '../../../content/lessons/prefer/recipe';

const at = (name: string): number => STYLES.findIndex((s) => s.name === name);
const show = (xs: readonly number[]): string[] => xs.map((x) => x.toFixed(2));

describe('the votes', () => {
  it('are 24, with the wins and losses of the brief', () => {
    expect(VOTES).toHaveLength(24);
    const record = STYLES.map((_, i) => [VOTES.filter(([w]) => w === i).length, VOTES.filter(([, l]) => l === i).length]);
    expect(record).toEqual([
      [7, 2],
      [3, 12],
      [4, 10],
      [10, 0],
    ]);
  });

  it('never contain the held-back contest, either way round', () => {
    const [a, b] = HELD.map(at);
    expect(VOTES.some(([w, l]) => (w === a && l === b) || (w === b && l === a))).toBe(false);
  });
});

describe('the scorer', () => {
  it('starts at a loss of ln 2, a coin flip for every contest', () => {
    expect(fit(0).loss).toBeCloseTo(Math.log(2), 12);
    expect(fit(0).loss.toFixed(2)).toBe('0.69');
  });

  it('moves both scores by 0.3 × 0.5 = 0.15 on the first vote', () => {
    const s = [0, 0, 0, 0];
    const [w, l] = VOTES[0];
    nudge(s, VOTES[0]);
    expect(s[w]).toBeCloseTo(0.15, 12);
    expect(s[l]).toBeCloseTo(-0.15, 12);
  });

  it('nudges by the step size times the slope of − ln P', () => {
    const s = [0.4, -0.7, 0.1, 0.9];
    const [w, l] = [2, 3];
    const e = 1e-6;
    const slope = (-Math.log(beats(s[w] + e, s[l])) + Math.log(beats(s[w] - e, s[l]))) / (2 * e);
    const t = [...s];
    nudge(t, [w, l]);
    expect(t[w] - s[w]).toBeCloseTo(-STEP * slope, 7);
    expect(t[l] - s[l]).toBeCloseTo(STEP * slope, 7);
  });

  it('has the scores and loss the figure shows after 1 pass', () => {
    const r = fit(1);
    expect(show(r.scores)).toEqual(['0.37', '-0.81', '-0.48', '0.93']);
    expect(r.loss.toFixed(2)).toBe('0.42');
    expect(Math.round(beats(r.scores[at('Flattering')], r.scores[at('Clear')]) * 100)).toBe(64);
  });

  it('has the scores and loss the figure shows after 5 passes', () => {
    const r = fit(5);
    expect(show(r.scores)).toEqual(['0.24', '-1.35', '-0.84', '1.95']);
    expect(r.loss.toFixed(2)).toBe('0.36');
    expect(Math.round(beats(r.scores[at('Flattering')], r.scores[at('Clear')]) * 100)).toBe(85);
  });

  it('ends in the order the leash figure already uses', () => {
    const order = (xs: readonly number[]): number[] => xs.map((_, i) => i).sort((a, b) => xs[b] - xs[a]);
    expect(order(fit(5).scores)).toEqual(order(STYLES.map((s) => s.score)));
    expect(order(fit(5).scores).map((i) => STYLES[i].name)).toEqual(['Flattering', 'Clear', 'Curt', 'Rambling']);
  });

  it('is outvoted 4 times out of 24', () => {
    expect(upsets(fit(5).scores)).toBe(4);
  });
});
