/** What the lesson "parallel" computes. No DOM: its figures and tests/unit/lessons/parallel.test.ts run the same code. */
import * as LM from '@/model/engine';
import { model, words } from '@/visuals/shared';

export const MACHINES = [1, 2, 4, 8] as const;

/** The batch every split shares out: the first 24 sentences of the library. */
export const batch = (): string[] => LM.library().slice(0, 24);

export function shares(k: number): string[][] {
  const all = batch();
  const n = all.length / k;
  return Array.from({ length: k }, (_, i) => all.slice(i * n, (i + 1) * n));
}

export interface Split {
  /** what each machine found on its own share */
  parts: { loss: number; size: number }[];
  /** the machines' slopes, added back in proportion to their tokens */
  g: Float64Array;
  /** the slope one machine finds from the whole batch */
  one: Float64Array;
  /** the largest difference between the two, over every number of the model */
  diff: number;
}

const size = (g: Float64Array): number => Math.sqrt(LM.dot(g, g));
export { size };

export function splitSlope(k: number): Split {
  const m = model();
  const tokens = (sents: string[]): number => sents.reduce((n, s) => n + LM.seq(s).length - 1, 0);
  const total = tokens(batch());
  const g = new Float64Array(m.n);
  const parts = shares(k).map((share) => {
    const r = m.slope(share);
    const weight = tokens(share) / total;
    r.g.forEach((v, i) => (g[i] += v * weight));
    return { loss: r.loss, size: size(r.g) };
  });
  const one = m.slope(batch()).g;
  let diff = 0;
  one.forEach((v, i) => (diff = Math.max(diff, Math.abs(v - g[i]))));
  return { parts, g, one, diff };
}

/** The twelve tables, cut between attention and the thinking layer. */
export const PIPELINE: readonly [readonly LM.PartName[], readonly LM.PartName[]] = [
  ['E', 'P', 'Wq', 'Wk', 'Wv', 'Wo'],
  ['W1', 'b1', 'W2', 'b2', 'U', 'bU'],
];

/** How many numbers each of the two machines holds, and how many cross between them for each token. */
export function pipelineCut(): { held: [number, number]; crossing: number } {
  const m = model();
  const count = (keys: readonly LM.PartName[]): number => keys.reduce((n, k) => n + m.sz[k], 0);
  return { held: [count(PIPELINE[0]), count(PIPELINE[1])], crossing: LM.D };
}

export interface TensorCut {
  /** the switches each machine computed, at the blank of the cat sentence */
  halves: [number[], number[]];
  /** how many numbers of W1 and b1 each machine needs */
  held: number;
  /** the largest difference between the joined halves and the unsplit run */
  diff: number;
}

/** The thinking layer's switches after "the cat sat on the", worked out in two halves that never see each other. */
export function tensorCut(): TensorCut {
  const m = model();
  const f = m.forward(LM.context(words('cat', 'sat')));
  const t = f.T - 1;
  const half = LM.HID / 2;
  const run = (from: number): number[] => {
    // this machine's own copy of its columns of W1 and its part of b1, and nothing else
    const W1 = Array.from({ length: LM.D }, (_, j) => m.w.slice(m.off.W1 + j * LM.HID + from, m.off.W1 + j * LM.HID + from + half));
    const b1 = m.w.slice(m.off.b1 + from, m.off.b1 + from + half);
    return Array.from(b1, (b, i) => {
      let a = b;
      for (let j = 0; j < LM.D; j++) a += f.x1[t][j] * W1[j][i];
      return a > 0 ? a : 0;
    });
  };
  const halves: [number[], number[]] = [run(0), run(half)];
  let diff = 0;
  halves.flat().forEach((v, i) => (diff = Math.max(diff, Math.abs(v - f.h[t][i]))));
  return { halves, held: (LM.D + 1) * half, diff };
}

/** What can be shared out between machines, in the order of the ZeRO paper's three stages. */
export type Stage = 0 | 1 | 2 | 3;

/** Bytes for each of the model's numbers while training, as counted in the ZeRO paper (arXiv 1910.02054, Section 3.1). */
export const BYTES = {
  /** the number itself, at 16 bits */
  numbers: 2,
  /** its slope, at 16 bits */
  slopes: 2,
  /** the nudging rule's memory: a 32-bit copy of the number and Adam's two running averages, at 32 bits each */
  rule: 12,
} as const;

/** The size of the model in the paper's worked example (Figure 1), shared over 64 machines there. */
export const PAPER_N = 7.5e9;

/**
 * Bytes on one machine for a model of n numbers, by the paper's formulas (Sections 5.1 to 5.3):
 * stage 1 shares out the nudging rule's memory, stage 2 the slopes too, stage 3 the numbers as well.
 */
export function memory(stage: Stage, machines: number, n: number): { numbers: number; slopes: number; rule: number; total: number } {
  const part = (bytes: number, from: Stage): number => (bytes * n) / (stage >= from ? machines : 1);
  const numbers = part(BYTES.numbers, 3);
  const slopes = part(BYTES.slopes, 2);
  const rule = part(BYTES.rule, 1);
  return { numbers, slopes, rule, total: numbers + slopes + rule };
}

/** How many in-between numbers one forward run of the cat sentence keeps for each token, and how many the input alone is. */
export function kept(): { tokens: number; all: number; input: number; diff: number } {
  const m = model();
  const ids = LM.context(words('cat', 'sat'));
  const f = m.forward(ids);
  const t = f.T - 1;
  const rows = [f.x0, f.q, f.k, f.v, f.z, f.ao, f.x1, f.hp, f.h, f.mo, f.x2, ...f.att];
  const all = rows.reduce((n, x) => n + x[t].length, 0);
  // the second run, from the input again: are the values the same ones?
  const again = m.forward(ids);
  let diff = 0;
  again.x2.forEach((row, i) => row.forEach((v, j) => (diff = Math.max(diff, Math.abs(v - f.x2[i][j])))));
  return { tokens: f.T, all, input: f.x0[t].length, diff };
}
