/** The numbers the lesson "steady" quotes about our model, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import {
  BATCH,
  BATCHES,
  NUDGES,
  PEAK,
  PLAIN,
  SEEDS,
  WARM,
  likeness,
  limitRun,
  shapeRun,
  stepAt,
  worst,
  type Run,
} from '../../../content/lessons/steady/recipe';

// whole training runs: about a second each alone, several when other tests share the processor
const T = { timeout: 60_000 };
const lib = LM.library();

describe('the three shapes', () => {
  /** loss at the end / worst batch loss after nudge 20 */
  const cell = (run: Run): string => `${run.loss().toFixed(2)} / ${worst(run.losses).toFixed(1)}`;
  const calm: Record<'warm' | 'warmDecay', string[]> = {
    warm: ['0.72 / 1.2', '0.73 / 1.2', '0.72 / 1.2', '0.74 / 1.2', '0.72 / 1.2'],
    warmDecay: ['0.70 / 1.2', '0.70 / 1.2', '0.70 / 1.2', '0.70 / 1.2', '0.70 / 1.2'],
  };
  for (const shape of ['warm', 'warmDecay'] as const)
    for (const seed of SEEDS)
      it(`${shape}, starting point ${seed}: ${calm[shape][seed - 1]}`, T, () => {
        expect(cell(shapeRun(shape, seed).run())).toBe(calm[shape][seed - 1]);
      });

  // A run that blows up is chaotic: a difference in the last bit of one exp() changes its digits (Node and Chromium
  // already disagree, and so do macOS and Linux). Whether it then recovers is chance too: starting point 1 recovers on
  // a Mac and not on CI. Only whether it blows up is pinned; the figure words the rest from the live run.
  const constant = ['blows up', 'survives', 'blows up', 'blows up', 'blows up'];
  for (const seed of SEEDS)
    it(`constant, starting point ${seed}: ${constant[seed - 1]}`, T, () => {
      const run = shapeRun('constant', seed).run();
      const top = worst(run.losses);
      const end = run.loss();
      expect(top < 2 ? 'survives' : 'blows up').toBe(constant[seed - 1]);
      if (top >= 2) expect(top).toBeGreaterThan(5);
      // the last shape always ends lowest: the figure says so
      expect(end).toBeGreaterThan(0.705);
    });
});

describe('the limit', () => {
  for (const seed of SEEDS) {
    it(`without it, starting point ${seed} is not a number by nudge 6`, T, () => {
      const run = limitRun(0, seed).run();
      expect(run.losses).toHaveLength(6);
      expect(run.losses[5]).toBeNaN();
    });
    it(`with it, starting point ${seed} finishes and ends under 0.9`, T, () => {
      const run = limitRun(PLAIN.limit, seed).run();
      expect(run.losses).toHaveLength(NUDGES);
      expect(run.loss()).toBeLessThan(0.9);
    });
  }

  it('has the numbers the figure shows, from starting point 4', T, () => {
    const run = limitRun(PLAIN.limit, 4).run();
    expect(Math.max(...run.norms).toFixed(1)).toBe('7.2');
    expect(run.loss().toFixed(2)).toBe('0.73');
  });

  it('g ← g × c / size when size > c', () => {
    const m = new LM.Model(4);
    const batch = lib.slice(0, BATCH);
    const { g } = m.slope(batch);
    const size = Math.sqrt(LM.dot(g, g));
    expect(size).toBeGreaterThan(PLAIN.limit);
    const t = m.clone();
    new LM.Trainer(t, batch, { batch: BATCH, rule: 'plain', lr: 1, clip: PLAIN.limit }).step();
    g.forEach((v, i) => expect(m.w[i] - t.w[i]).toBeCloseTo((v * PLAIN.limit) / size, 10));
  });
});

describe('the batch', () => {
  it('agrees with the whole library 72% at 1, 98% at 24, 99.6% at 96, and more with every size', T, () => {
    const all = BATCHES.map(likeness);
    expect(all.map((x) => (x * 100).toFixed(0))).toEqual(['72', '84', '91', '95', '98', '100']);
    expect((likeness(96) * 100).toFixed(1)).toBe('99.6');
    for (let i = 1; i < all.length; i++) expect(all[i]).toBeGreaterThan(all[i - 1]);
  });

  it('takes 344 nudges a pass at 1 and 15 at 24', () => {
    expect(Math.ceil(lib.length / 1)).toBe(344);
    expect(Math.ceil(lib.length / BATCH)).toBe(15);
  });
});

describe('the maths', () => {
  it('step = top × nudge / W while easing in', () => {
    expect(WARM).toBe(30);
    for (let s = 1; s <= WARM; s++) expect(stepAt('warm', s)).toBeCloseTo((PEAK * s) / WARM, 15);
    expect(stepAt('warm', 15)).toBeCloseTo(PEAK / 2, 15);
  });

  it('step = top × ( 1 + cos( π × done ) ) / 2 after it', () => {
    for (let s = WARM; s <= NUDGES; s++) {
      const done = (s - WARM) / (NUDGES - WARM);
      expect(stepAt('warmDecay', s)).toBeCloseTo((PEAK * (1 + Math.cos(Math.PI * done))) / 2, 15);
    }
    expect(stepAt('warmDecay', (WARM + NUDGES) / 2)).toBeCloseTo(PEAK / 2, 15);
    expect(stepAt('warmDecay', NUDGES)).toBeCloseTo(0, 15);
  });

  it('first nudge ≈ − step × sign( g ): 0.0598 for the faintest slope, 0.0600 for the steepest', () => {
    const m = new LM.Model(4);
    const before = Float64Array.from(m.w);
    // the batch the trainer will draw first, found by letting it draw on a copy
    const seen: number[][] = [];
    const spy = m.clone();
    const forward = spy.forward.bind(spy);
    spy.forward = (ids, opt) => {
      seen.push(ids);
      return forward(ids, opt);
    };
    new LM.Trainer(spy, lib, { batch: BATCH, seed: 4, lr: PEAK }).step();
    const data = lib.map(LM.seq);
    const batch = seen.map((ids) => data.find((s) => s.slice(0, -1).join() === ids.join())!);
    const { g } = m.slope(batch);
    let faint = -1;
    let steep = -1;
    g.forEach((v, i) => {
      const moved = spy.w[i] - before[i];
      if (Math.abs(v) < 1e-9) return;
      expect(Math.sign(moved)).toBe(-Math.sign(v));
      expect(Math.abs(moved)).toBeGreaterThan(0.0597);
      expect(Math.abs(moved)).toBeLessThanOrEqual(PEAK);
      if (faint < 0 || Math.abs(v) < Math.abs(g[faint])) faint = i;
      if (steep < 0 || Math.abs(v) > Math.abs(g[steep])) steep = i;
    });
    expect(Math.abs(g[faint]).toFixed(6)).toBe('0.000003');
    expect(Math.abs(spy.w[faint] - before[faint]).toFixed(4)).toBe('0.0598');
    expect(Math.abs(spy.w[steep] - before[steep]).toFixed(4)).toBe('0.0600');
  });

  it('w ← w × ( 1 − step × decay ) after the nudge', () => {
    const plain = new LM.Model(4);
    const decayed = new LM.Model(4);
    new LM.Trainer(plain, lib, { batch: BATCH, seed: 4, lr: PEAK }).step();
    new LM.Trainer(decayed, lib, { batch: BATCH, seed: 4, lr: PEAK, wd: 0.1 }).step();
    plain.w.forEach((v, i) => expect(decayed.w[i]).toBeCloseTo(v * (1 - PEAK * 0.1), 14));
  });

  it('four batches of 6, added up, are the nudge of one batch of 24', () => {
    const one = new LM.Model(4);
    const four = new LM.Model(4);
    new LM.Trainer(one, lib, { batch: 24, seed: 4, lr: PEAK }).step();
    new LM.Trainer(four, lib, { batch: 6, accum: 4, seed: 4, lr: PEAK }).step();
    let most = 0;
    one.w.forEach((v, i) => (most = Math.max(most, Math.abs(v - four.w[i]))));
    expect(most).toBeLessThan(1e-12);
  });

  it('after 10 nudges a number has moved 0.20 with a constant step and 0.07 easing in; it started 0.23 from zero', () => {
    expect(shapeRun('constant', 4).run(10).moved().toFixed(2)).toBe('0.20');
    expect(shapeRun('warm', 4).run(10).moved().toFixed(2)).toBe('0.07');
    const w = new LM.Model(4).w;
    expect((w.reduce((a, v) => a + Math.abs(v), 0) / w.length).toFixed(2)).toBe('0.23');
  });
});
