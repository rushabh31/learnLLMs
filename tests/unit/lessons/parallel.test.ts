/** The numbers the lesson "parallel" quotes about our model, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import {
  MACHINES,
  PAPER_N,
  batch,
  kept,
  memory,
  pipelineCut,
  shares,
  splitSlope,
  tensorCut,
  type Stage,
} from '../../../content/lessons/parallel/recipe';

const M = model();
const STAGES = [0, 1, 2, 3] as const;

describe('splitting the batch', () => {
  it('shares out all 24 sentences, each once', () => {
    for (const k of MACHINES) expect(shares(k).flat()).toEqual(batch());
    expect(batch()).toHaveLength(24);
  });

  it.each(MACHINES)('over %i machines gives the slope of one machine', (k) => {
    const r = splitSlope(k);
    expect(r.parts).toHaveLength(k);
    expect(r.g).toHaveLength(3643);
    expect(r.diff).toBeLessThan(1e-12);
    // what the figure prints
    expect(r.diff.toFixed(6)).toBe('0.000000');
  });

  it('leaves the shipped model alone', () => {
    const before = Array.from(M.w);
    splitSlope(4);
    expect(Array.from(M.w)).toEqual(before);
  });
});

describe('cutting the model', () => {
  it('between layers: 1,840 numbers and 1,803, with 16 crossing for each token', () => {
    const cut = pipelineCut();
    expect(cut.held).toEqual([1840, 1803]);
    expect(cut.held[0] + cut.held[1]).toBe(M.n);
    expect(cut.crossing).toBe(16);
  });

  it('inside the thinking layer: two halves of 16 switches, joined, differ by 0', () => {
    const cut = tensorCut();
    expect(cut.halves.map((h) => h.length)).toEqual([16, 16]);
    expect(cut.held).toBe(272);
    expect(cut.diff).toBe(0);
  });
});

describe('training memory, by the ZeRO paper’s count', () => {
  it('reproduces the paper’s example: 7.5 billion numbers on 64 devices (Figure 1 and Table 1)', () => {
    expect(STAGES.map((s) => (memory(s, 64, PAPER_N).total / 1e9).toFixed(2))).toEqual(['120.00', '31.41', '16.64', '1.88']);
  });

  it('never grows as more is shared, and the last stage is the first divided by the machines', () => {
    for (const m of [1, 2, 4, 8, 16, 32, 64]) {
      const t = STAGES.map((s) => memory(s, m, M.n).total);
      for (let i = 1; i < 4; i++) expect(t[i]).toBeLessThanOrEqual(t[i - 1]);
      expect(t[3]).toBeCloseTo(t[0] / m, 9);
    }
  });

  it('matches the formulas in the text', () => {
    const n = M.n;
    for (const m of [2, 8, 64]) {
      const by: Record<Stage, number> = { 0: 16 * n, 1: 4 * n + (12 * n) / m, 2: 2 * n + (14 * n) / m, 3: (16 * n) / m };
      for (const s of STAGES) expect(memory(s, m, n).total).toBeCloseTo(by[s], 9);
    }
  });

  it('for our model on 64 machines: 58,288, 15,255, 8,083 and 911 bytes', () => {
    expect(STAGES.map((s) => Math.round(memory(s, 64, M.n).total))).toEqual([58288, 15255, 8083, 911]);
  });
});

describe('the maths', () => {
  const sents = batch();

  it('L = − Σ ln p / N', () => {
    let sum = 0;
    let N = 0;
    for (const s of sents) {
      const ids = LM.seq(s);
      const f = M.forward(ids.slice(0, -1));
      for (let t = 0; t < f.T; t++) sum += Math.log(f.probs[t][ids[t + 1]]);
      N += f.T;
    }
    expect(M.slope(sents).loss).toBeCloseTo(-sum / N, 12);
  });

  it('g = ( n₁ × g₁ + n₂ × g₂ ) / ( n₁ + n₂ )', () => {
    const [a, b] = shares(2);
    const count = (x: string[]): number => x.reduce((n, s) => n + LM.seq(s).length - 1, 0);
    const [n1, n2] = [count(a), count(b)];
    const g1 = M.slope(a).g;
    const g2 = M.slope(b).g;
    M.slope(sents).g.forEach((v, i) => expect((n1 * g1[i] + n2 * g2[i]) / (n1 + n2)).toBeCloseTo(v, 12));
  });

  it('h_i = max( 0, x₁ · W₁[ i ] + b₁[ i ] )', () => {
    const f = M.forward(LM.context('the cat sat on the'));
    const t = f.T - 1;
    for (let i = 0; i < LM.HID; i++) {
      const column = Array.from({ length: LM.D }, (_, j) => M.w[M.off.W1 + j * LM.HID + i]);
      expect(f.h[t][i]).toBeCloseTo(Math.max(0, LM.dot(f.x1[t], column) + M.w[M.off.b1 + i]), 12);
    }
  });
});

describe('what a forward run keeps', () => {
  it('220 numbers for each of the 6 tokens of the cat sentence, against 16 for the input, and a second run repeats it', () => {
    expect(kept()).toEqual({ tokens: 6, all: 220, input: 16, diff: 0 });
  });
});
