/** The numbers the lesson "exam" quotes about our model, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import {
  CRAM,
  PAPERS,
  STARVED,
  crammer,
  fixed,
  gap,
  mark,
  placeExam,
  reader,
  score,
  se,
  starved,
  starvedLibrary,
} from '../../../content/lessons/exam/recipe';

describe('the two papers', () => {
  it('have the most common ending in the sea stories as every answer', () => {
    const ship = LM.shipLibrary();
    for (const q of PAPERS.flat()) {
      const counts: Record<string, number> = {};
      for (const s of ship)
        if (s.startsWith(q.ctx + ' ')) {
          const w = s.slice(q.ctx.length + 1).split(' ')[0];
          counts[w] = (counts[w] ?? 0) + 1;
        }
      expect(Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0], q.ctx).toBe(q.answer);
    }
  });

  it('share no sentence: nothing from the second paper is in the crammer’s training text', () => {
    for (const q of PAPERS[1]) expect(CRAM).not.toContain(`${q.ctx} ${q.answer} .`);
  });

  it('are all in the sea stories, as the figure’s note admits', () => {
    for (const q of PAPERS.flat()) expect(LM.shipLibrary()).toContain(`${q.ctx} ${q.answer} .`);
  });

  // the two copies are trained on first use: room for a busy machine
  it.each([
    ['before any ship training', model, 0, 1],
    ['read the sea stories', reader, 5, 5],
    ['studied the exam paper', crammer, 5, 0],
  ])('%s', { timeout: 20_000 }, (_, m, first, second) => {
    expect(PAPERS.map((p) => score(mark(m(), p)))).toEqual([first, second]);
  });

  it('has the crammer’s answer to where the parrot sat', () => {
    expect(mark(crammer(), PAPERS[1])[0].says).toBe('deck');
  });
});

describe('the exam with a hole in its library', () => {
  it('keeps 4 bird stories', () => {
    const birds = (l: string[]): number => l.filter((s) => s.includes('bird')).length;
    expect(birds(starvedLibrary())).toBe(STARVED.kept);
    expect(STARVED.kept).toBe(4);
    expect(birds(LM.library())).toBeGreaterThan(STARVED.kept);
  });

  it('scores 18 of 21 with exactly the bird’s three wrong, and 21 of 21 after the fix', { timeout: 20_000 }, () => {
    const m = starved();
    const before = mark(m, placeExam);
    expect(placeExam).toHaveLength(21);
    expect(score(before)).toBe(18);
    expect(placeExam.filter((_, i) => !before[i].right).map((q) => q.who)).toEqual(['bird', 'bird', 'bird']);
    expect(score(mark(fixed(m), placeExam))).toBe(21);
    expect(score(mark(m, placeExam))).toBe(18);
  });

  it('is a full mark for the shipped model', () => {
    expect(score(mark(model(), placeExam))).toBe(21);
  });
});

describe('the maths', () => {
  it('SE = √( p × ( 1 − p ) / n ) is the spread of the share of right answers', () => {
    // by hand: the standard deviation of k / n, with k binomial
    const n = 21;
    const p = 18 / 21;
    let choose = 1;
    let v = 0;
    for (let k = 0; k <= n; k++) {
      v += choose * p ** k * (1 - p) ** (n - k) * (k / n - p) ** 2;
      choose = (choose * (n - k)) / (k + 1);
    }
    expect(se(p, n)).toBeCloseTo(Math.sqrt(v), 10);
  });

  it('gives the numbers the text quotes', () => {
    expect(se(0.8, 5).toFixed(3)).toBe('0.179');
    expect(se(0.8, 100).toFixed(2)).toBe('0.04');
    expect((se(0.8, 1000) * 100).toFixed(0)).toBe('1');
    expect((18 / 21).toFixed(3)).toBe('0.857');
    expect((1 - 18 / 21).toFixed(3)).toBe('0.143');
    expect(se(18 / 21, 21).toFixed(3)).toBe('0.076');
  });

  it('gap = ( b − c ) / n with SE √( b + c ) / n, for the reader against the crammer', () => {
    const g = gap(mark(reader(), PAPERS[1]), mark(crammer(), PAPERS[1]));
    expect(g).toEqual({ b: 5, c: 0, gap: 1, se: Math.sqrt(5) / 5 });
    expect(g.se.toFixed(3)).toBe('0.447');
    expect((g.gap / g.se).toFixed(0)).toBe('2');
  });
});
