/** The numbers the lesson "monitor" quotes about our model, and the formulas of its two maths sections. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { FAULTS, PHASES, best, clock, faultRun, gapPoints, peak, perplexity } from '../../../content/lessons/monitor/recipe';

const f2 = (x: number): string => x.toFixed(2);
const ends = (n: number) => {
  const p = gapPoints(n);
  return { first: p[0], last: p[p.length - 1], low: best(p) };
};

describe('seen and unseen stories', () => {
  it('the two cat sentences the text names: one is among the 16 stories, the other is not', () => {
    const seen = LM.library().slice(0, 16);
    expect(seen).toContain('the cat lay on the mat .');
    expect(seen).not.toContain('the cat slept on the mat .');
    expect(LM.library().slice(16)).toContain('the cat slept on the mat .');
  });

  it('16 stories: seen falls to 0.39, unseen dips to 1.97 at nudge 10 and ends at 4.95, above its start', { timeout: 30_000 }, () => {
    const { first, last, low } = ends(16);
    expect([first.seen, first.unseen].map(f2)).toEqual(['4.26', '4.31']);
    expect([last.seen, last.unseen].map(f2)).toEqual(['0.39', '4.95']);
    expect([low.at, f2(low.unseen)]).toEqual([10, '1.97']);
    expect(last.unseen).toBeGreaterThan(first.unseen);
  });

  it('64 stories: unseen comes down to 0.97 and creeps back up to 1.26, a gap of 0.68', { timeout: 30_000 }, () => {
    const { last, low } = ends(64);
    expect(f2(low.unseen)).toBe('0.97');
    expect([last.seen, last.unseen, last.unseen - last.seen].map(f2)).toEqual(['0.58', '1.26', '0.68']);
  });

  it('300 stories: the two losses end close together', { timeout: 30_000 }, () => {
    const { last } = ends(300);
    expect([last.seen, last.unseen].map(f2)).toEqual(['0.70', '0.75']);
    expect(last.unseen - last.seen).toBeLessThan(0.1);
  });

  it('measures every 10 nudges from 0 to 400', { timeout: 30_000 }, () => {
    expect(gapPoints(16).map((p) => p.at)).toEqual(Array.from({ length: 41 }, (_, i) => i * 10));
  });
});

describe('three runs', () => {
  it('are shown as A too big, B healthy, C no limit', () => {
    expect(FAULTS).toEqual(['tooBig', 'healthy', 'noLimit']);
  });

  it('healthy: the loss flattens near 0.7 and the slope size never passes 2.0', { timeout: 30_000 }, () => {
    const r = faultRun('healthy');
    expect(r.brokeAfter).toBeNull();
    expect(peak(r.norm).value.toFixed(1)).toBe('2.0');
    expect(peak(r.norm, 5).value).toBeLessThan(2.5);
    const tail = r.loss.slice(-50).reduce((a, b) => a + b, 0) / 50;
    expect(tail.toFixed(1)).toBe('0.7');
  });

  // only the shape is asserted: the height and place of the spike came out different in Node and in Chromium
  it('too big: the loss falls, then spikes, and the slope size leaps', { timeout: 30_000 }, () => {
    const r = faultRun('tooBig');
    expect(r.brokeAfter).toBeNull();
    expect(Math.min(...r.loss.slice(0, 20))).toBeLessThan(1.5);
    expect(peak(r.loss, 20).value).toBeGreaterThan(10);
    expect(peak(r.norm, 20).value).toBeGreaterThan(100);
  });

  it('no limit: after 5 nudges the loss is no longer a number', () => {
    const r = faultRun('noLimit');
    expect(r.brokeAfter).toBe(5);
    expect(r.loss).toHaveLength(5);
    expect(peak(r.norm).value).toBeGreaterThan(1e100);
    expect(peak(r.norm).value).toBeLessThan(1e130); // the top of the chart's scale
  });
});

describe('the stopwatch', () => {
  it('gives three shares, each above 0, that add up to 100%', () => {
    const c = clock();
    c.step(5);
    expect(c.nudges).toBe(5);
    const total = PHASES.reduce((a, p) => a + c.ms[p], 0);
    for (const p of PHASES) expect(c.ms[p]).toBeGreaterThan(0);
    expect(PHASES.reduce((a, p) => a + (c.ms[p] / total) * 100, 0)).toBeCloseTo(100, 9);
  });
});

describe('the maths', () => {
  it('loss = − Σ ln p / tokens, on sentences left out of training', () => {
    const m = new LM.Model(4);
    const held = LM.library().slice(16, 40);
    let sum = 0;
    let tokens = 0;
    for (const s of held) {
      const ids = LM.seq(s);
      const f = m.forward(ids.slice(0, -1));
      ids.slice(1).forEach((y, t) => {
        sum -= Math.log(f.probs[t][y]);
        tokens++;
      });
    }
    expect(m.loss(held)).toBeCloseTo(sum / tokens, 12);
  });

  it('slope size = √( Σ g² ) is the norm the trainer reports', () => {
    const lib = LM.library();
    const tr = new LM.Trainer(new LM.Model(4), lib, { batch: lib.length });
    const { g } = tr.model.slope(lib);
    tr.step();
    expect(tr.norm).toBeCloseTo(Math.sqrt(g.reduce((a, x) => a + x * x, 0)), 9);
  });

  it('perplexity = e^loss: 1.5 choices on the 16 stories, 141 on unseen ones', { timeout: 30_000 }, () => {
    const { last } = ends(16);
    expect(perplexity(last.seen).toFixed(1)).toBe('1.5');
    expect(Math.round(perplexity(last.unseen))).toBe(141);
    expect(perplexity(Math.log(LM.V))).toBeCloseTo(LM.V, 9);
  });
});
