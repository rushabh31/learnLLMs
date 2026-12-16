/** What the lesson "calibrate" computes. No DOM: its figures and tests/unit/lessons/calibrate.test.ts run the same code. */
import * as LM from '@/model/engine';
import { quantModel, quantize } from '@/visuals/quant';
import { model } from '@/visuals/shared';

export const BITS = [4, 3, 2] as const;
export type Bits = (typeof BITS)[number];

/** The sentences every length of ruler is tried on. */
export const CALIB: readonly string[] = LM.library().slice(0, 32);
/** The lengths tried for each table: 1, 0.95 … 0.3 of the way to its largest number. */
export const LENGTHS: readonly number[] = Array.from({ length: 15 }, (_, i) => (100 - 5 * i) / 100);

const blinds = new Map<Bits, LM.Model>();

/** The shipped model rounded with every ruler at full length, as in the lesson Shrinking. */
export function blind(bits: Bits): LM.Model {
  let m = blinds.get(bits);
  if (!m) blinds.set(bits, (m = quantModel(model(), bits)));
  return m;
}

export interface Search {
  model: LM.Model;
  /** the length kept for each table, as a share of the full ruler */
  clips: Partial<Record<LM.PartName, number>>;
  /** tables finished, out of `total` */
  done: number;
  total: number;
  /** choose the ruler for the next table; false once every table has one */
  step(): boolean;
}

const searches = new Map<Bits, Search>();

/**
 * The search of `calibrate` in @/visuals/quant, one table per call to `step` so a figure can stay live while it runs.
 * The unit test holds it equal to `calibrate`. One search per number of bits, shared by the figures.
 */
export function watched(bits: Bits): Search {
  let s = searches.get(bits);
  if (s) return s;
  const full = model();
  const keys = Object.keys(full.off) as LM.PartName[];
  const search: Search = {
    model: full.clone(),
    clips: {},
    done: 0,
    total: keys.length,
    step() {
      const k = keys[search.done];
      if (!k) return false;
      const a = full.off[k];
      const table = full.w.subarray(a, a + full.sz[k]);
      let best = Infinity;
      let keep = 1;
      for (const c of LENGTHS) {
        search.model.w.set(quantize(table, bits, 'absmax', c).w, a);
        const loss = search.model.loss(CALIB);
        if (loss < best) {
          best = loss;
          keep = c;
        }
      }
      search.model.w.set(quantize(table, bits, 'absmax', keep).w, a);
      search.clips[k] = keep;
      return ++search.done < keys.length;
    },
  };
  searches.set(bits, (s = search));
  return s;
}

/** Every different opening of a library sentence: the places where the model has to name a next word. */
export function openings(): string[] {
  const all = LM.library().flatMap((s) => {
    const w = s.split(' ');
    return w.slice(1).map((_, t) => w.slice(0, t + 1).join(' '));
  });
  return [...new Set(all)];
}

/** In how many openings the top word of `m` is the top word of the unrounded model. */
export function agree(m: LM.Model): number {
  return openings().filter((c) => LM.top(m.next(c), 1)[0].i === LM.top(model().next(c), 1)[0].i).length;
}

/** How many numbers of one table are stored as zero, with its ruler at `clip` of the full length. */
export function zeros(k: LM.PartName, bits: Bits, clip: number): number {
  const m = model();
  return quantize(m.w.subarray(m.off[k], m.off[k] + m.sz[k]), bits, 'absmax', clip).q.filter((q) => q === 0).length;
}

/** The seven numbers of the outlier figure that stay put, chosen for the figure. */
export const OTHERS: readonly number[] = [-0.21, -0.12, -0.07, 0.09, 0.17, 0.24, 0.3];
/** The input the stray number is multiplied by. The other seven inputs are 1. */
export const INPUT = 0.1;
export const OUTLIER_BITS = 3;

export interface Outlier {
  k: number;
  /** the eight numbers that get rounded, the stray one last */
  numbers: number[];
  /** the input each of them is multiplied by */
  inputs: number[];
  rounded: number[];
  /** the gap between two marks */
  gap: number;
  /** how many of the eight are stored as zero */
  lost: number;
  /** stray number times its input, before rounding */
  product: number;
  /** the eight products added up, before and after rounding */
  should: number;
  answer: number;
}

/** Round the eight numbers. With `shared`, first divide the stray number by k and multiply its input by k. */
export function share(stray: number, shared: boolean): Outlier {
  const k = shared ? Math.max(1, stray / Math.max(...OTHERS.map(Math.abs))) : 1;
  const numbers = [...OTHERS, stray / k];
  const inputs = [...OTHERS.map(() => 1), INPUT * k];
  const r = quantize(numbers, OUTLIER_BITS);
  const dot = (w: ArrayLike<number>): number => inputs.reduce((t, x, i) => t + x * w[i], 0);
  return {
    k,
    numbers,
    inputs,
    rounded: Array.from(r.w),
    gap: r.scale,
    lost: r.q.filter((q) => q === 0).length,
    product: numbers[7] * inputs[7],
    should: dot(numbers),
    answer: dot(r.w),
  };
}
