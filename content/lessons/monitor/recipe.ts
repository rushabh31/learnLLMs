/** What the lesson "monitor" trains and measures. No DOM: its figures and tests/unit/lessons/monitor.test.ts run the same code. */
import * as LM from '@/model/engine';

/* ---------- seen and unseen stories ---------- */

export const STORIES = [16, 64, 300] as const;
export const GAP = { seed: 4, lr: 0.02, maxBatch: 24, steps: 400, every: 10 } as const;

export interface Point {
  /** nudges so far */
  at: number;
  seen: number;
  unseen: number;
}

export interface GapRun {
  /** both losses, measured every `GAP.every` nudges from nudge 0 on */
  readonly points: readonly Point[];
  /** Do up to n nudges. True once the run is finished. */
  step(n: number): boolean;
}

/** A fresh model learning from the first n library sentences, with the loss on the rest measured beside it. */
export function gapRun(n: number): GapRun {
  const lib = LM.library();
  const seen = lib.slice(0, n);
  const unseen = lib.slice(n);
  const m = new LM.Model(GAP.seed);
  const tr = new LM.Trainer(m, seen, { lr: GAP.lr, batch: Math.min(n, GAP.maxBatch), seed: GAP.seed });
  const points: Point[] = [];
  const measure = (): void => void points.push({ at: tr.steps, seen: m.loss(seen), unseen: m.loss(unseen) });
  measure();
  return {
    points,
    step(k) {
      for (let i = 0; i < k && tr.steps < GAP.steps; i++) {
        tr.step();
        if (tr.steps % GAP.every === 0) measure();
      }
      return tr.steps >= GAP.steps;
    },
  };
}

const finished = new Map<number, readonly Point[]>();

/** The whole run for n stories, computed once. */
export function gapPoints(n: number): readonly Point[] {
  let p = finished.get(n);
  if (!p) {
    const r = gapRun(n);
    r.step(GAP.steps);
    finished.set(n, (p = r.points));
  }
  return p;
}

/** The measurement with the lowest loss on unseen stories. */
export const best = (points: readonly Point[]): Point => points.reduce((a, b) => (b.unseen < a.unseen ? b : a));

/** How many equally likely words a loss amounts to. */
export const perplexity = (loss: number): number => Math.exp(loss);

/* ---------- three runs on the whole library, one of them healthy ---------- */

export type FaultName = 'tooBig' | 'healthy' | 'noLimit';
/** In the order the reader meets them, as runs A, B and C. */
export const FAULTS: readonly FaultName[] = ['tooBig', 'healthy', 'noLimit'];
export const FAULT = { seed: 4, batch: 24, steps: 300 } as const;
const RULES: Record<FaultName, LM.TrainerOptions> = {
  healthy: { lr: 0.02 },
  tooBig: { lr: 0.1 },
  noLimit: { rule: 'plain', lr: 3 },
};

export interface FaultRun {
  /** the batch loss before each nudge, as long as it is a number */
  loss: number[];
  /** the slope size at each of the same nudges */
  norm: number[];
  /** how many nudges had been made when the loss stopped being a number; null if it never did */
  brokeAfter: number | null;
}

const faults = new Map<FaultName, FaultRun>();

export function faultRun(name: FaultName): FaultRun {
  let r = faults.get(name);
  if (r) return r;
  const tr = new LM.Trainer(new LM.Model(FAULT.seed), LM.library(), { ...RULES[name], batch: FAULT.batch, seed: FAULT.seed });
  r = { loss: [], norm: [], brokeAfter: null };
  while (tr.steps < FAULT.steps) {
    const before = tr.steps;
    const loss = tr.step();
    if (!Number.isFinite(loss) || !Number.isFinite(tr.norm)) {
      r.brokeAfter = before;
      break;
    }
    r.loss.push(loss);
    r.norm.push(tr.norm);
  }
  faults.set(name, r);
  return r;
}

/** The largest value in a list, and the nudge (counted from 1) where it was met. */
export function peak(xs: readonly number[], from = 0): { value: number; at: number } {
  let at = from;
  for (let i = from; i < xs.length; i++) if (xs[i] > xs[at]) at = i;
  return { value: xs[at], at: at + 1 };
}

/* ---------- where the time goes ---------- */

export const PHASES = ['forward', 'backward', 'update'] as const;
export type Phase = (typeof PHASES)[number];

export interface Clock {
  /** milliseconds spent in each phase so far */
  readonly ms: Readonly<Record<Phase, number>>;
  readonly nudges: number;
  step(n: number): void;
}

/**
 * The three calls inside `Trainer.step`, on a fresh model, with a stopwatch around each.
 * Each phase is timed for a whole batch at once, because browsers round `performance.now()`.
 */
export function clock(): Clock {
  const m = new LM.Model(FAULT.seed);
  const opt = new LM.Adam(m.n);
  const data = LM.library().map(LM.seq);
  const ms: Record<Phase, number> = { forward: 0, backward: 0, update: 0 };
  let nudges = 0;
  return {
    ms,
    get nudges() {
      return nudges;
    },
    step(n) {
      for (let k = 0; k < n; k++, nudges++) {
        const batch = Array.from({ length: FAULT.batch }, (_, i) => data[(nudges * FAULT.batch + i) % data.length]);
        const N = batch.reduce((a, s) => a + s.length - 1, 0);
        const g = new Float64Array(m.n);
        const t0 = performance.now();
        const runs = batch.map((s) => m.forward(s.slice(0, -1)));
        const t1 = performance.now();
        runs.forEach((f, i) => m.backward(f, batch[i].slice(1), g, null, 1 / N));
        const t2 = performance.now();
        opt.step(m.w, g);
        const t3 = performance.now();
        ms.forward += t1 - t0;
        ms.backward += t2 - t1;
        ms.update += t3 - t2;
      }
    },
  };
}
