/** What the lesson "steady" computes. No DOM: its figures and tests/unit/lessons/steady.test.ts run the same code. */
import * as LM from '@/model/engine';

export const PEAK = 0.06;
export const NUDGES = 300;
export const WARM = 30;
/** "Worst" loss is read after this nudge: before it, every run is still coming down from random. */
export const SETTLED = 20;
export const BATCH = 24;
export const SEEDS = [1, 2, 3, 4, 5] as const;

export type Shape = 'constant' | 'warm' | 'warmDecay';

/** The step size at nudge s, counted from 1. */
export function stepAt(shape: Shape, s: number): number {
  if (shape === 'constant') return PEAK;
  if (s <= WARM) return (PEAK * s) / WARM;
  if (shape === 'warm') return PEAK;
  return PEAK * 0.5 * (1 + Math.cos((Math.PI * (s - WARM)) / (NUDGES - WARM)));
}

export interface Run {
  /** the batch loss at each nudge so far */
  readonly losses: number[];
  /** the slope size at each nudge so far */
  readonly norms: number[];
  /** finished: out of nudges, or the loss is not a number */
  readonly done: boolean;
  /** do up to n more nudges */
  run(n?: number): this;
  /** the loss on the whole library, as the model is now */
  loss(): number;
  /** how far a number of the model is from where it started, on average */
  moved(): number;
}

function start(seed: number, opt: LM.TrainerOptions, before?: (tr: LM.Trainer, s: number) => void): Run {
  const m = new LM.Model(seed);
  const w0 = Float64Array.from(m.w);
  const lib = LM.library();
  const tr = new LM.Trainer(m, lib, { batch: BATCH, seed, ...opt });
  const losses: number[] = [];
  const norms: number[] = [];
  let done = false;
  return {
    losses,
    norms,
    get done() {
      return done;
    },
    run(n = NUDGES) {
      for (let i = 0; i < n && !done; i++) {
        before?.(tr, tr.steps + 1);
        const l = tr.step();
        losses.push(l);
        norms.push(tr.norm);
        done = !Number.isFinite(l) || tr.steps >= NUDGES;
      }
      return this;
    },
    loss: () => m.loss(lib),
    moved: () => m.w.reduce((d, v, i) => d + Math.abs(v - w0[i]), 0) / m.n,
  };
}

/** Our usual rule, Adam, from starting point `seed`, with the step size following `shape`. */
export function shapeRun(shape: Shape, seed: number): Run {
  return start(seed, { lr: PEAK }, (tr, s) => {
    tr.lr = stepAt(shape, s);
  });
}

/** The largest batch loss after the run has had time to come down. */
export const worst = (losses: readonly number[]): number => Math.max(...losses.slice(SETTLED));

export const PLAIN = { lr: 3, limit: 0.5 } as const;

/** The plain rule, w − step × slope, with a limit on the slope size (0 = none). */
export function limitRun(limit: number, seed: number): Run {
  return start(seed, { rule: 'plain', lr: PLAIN.lr, clip: limit });
}

export const BATCHES = [1, 2, 4, 8, 24, 96] as const;
export const TRIES = 40;

let whole: { m: LM.Model; data: number[][]; g: Float64Array } | null = null;
const alike = new Map<number, number>();

/** How alike a random batch's slope and the whole library's slope are (1 = same direction), averaged over 40 batches. */
export function likeness(batch: number): number {
  const known = alike.get(batch);
  if (known != null) return known;
  if (!whole) {
    const m = new LM.Model(4);
    const data = LM.library().map(LM.seq);
    whole = { m, data, g: m.slope(data).g };
  }
  const { m, data, g } = whole;
  const r = LM.rng(6);
  let sum = 0;
  for (let k = 0; k < TRIES; k++) {
    const pick = Array.from({ length: batch }, () => data[Math.floor(r() * data.length)]);
    sum += LM.cos(m.slope(pick).g, g);
  }
  alike.set(batch, sum / TRIES);
  return sum / TRIES;
}
