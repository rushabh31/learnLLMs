/** What the lesson "shrink" computes. No DOM: its figures and tests/unit/lessons/shrink.test.ts run the same code. */
import * as LM from '@/model/engine';
import { loraRun } from '@/visuals/maths';
import { bytes, quantize, quantModel, type Scheme } from '@/visuals/quant';
import { model } from '@/visuals/shared';

export const BITS = [8, 6, 5, 4, 3, 2] as const;

const cache = new Map<string, LM.Model>();

/** The shipped model with every table rounded to `bits`. Shared: clone it before training. */
export function shrunk(bits: number, scheme: Scheme = 'absmax'): LM.Model {
  const key = `${bits}${scheme}`;
  let m = cache.get(key);
  if (!m) cache.set(key, (m = quantModel(model(), bits, scheme)));
  return m;
}

/** One whole table of the shipped model. */
export function table(k: LM.PartName): Float64Array {
  const m = model();
  return m.w.subarray(m.off[k], m.off[k] + m.sz[k]);
}

export interface Ruler {
  /** the eight numbers shown */
  values: number[];
  /** the whole number stored for each of the eight */
  stored: number[];
  /** the value of the mark each of the eight lands on */
  lands: number[];
  /** every mark on the ruler, left to right: its value and the whole number that stands for it */
  ticks: { at: number; code: number }[];
  /** the gap between two marks */
  gap: number;
  /** how many marks no number of the whole table lands on */
  unused: number;
}

/** The bits the ruler figure is fixed at, few enough that the marks can be seen. */
export const RULER_BITS = 3;

function ruler(k: LM.PartName, values: number[], scheme: Scheme): Ruler {
  const t = quantize(table(k), RULER_BITS, scheme);
  const count = scheme === 'absmax' ? 2 ** RULER_BITS - 1 : 2 ** RULER_BITS;
  const first = scheme === 'absmax' ? -(count >> 1) : 0;
  const stored = values.map((v) => Math.max(first, Math.min(first + count - 1, Math.round(v / t.scale) + t.zero)));
  return {
    values,
    stored,
    lands: stored.map((q) => (q - t.zero) * t.scale),
    ticks: Array.from({ length: count }, (_, i) => ({ at: (first + i - t.zero) * t.scale, code: first + i })),
    gap: t.scale,
    unused: count - new Set(t.q).size,
  };
}

/** Eight balanced numbers and eight lopsided ones, each on both rulers of the table they come from. */
export function rulerSets(): Record<'balanced' | 'lopsided', Record<Scheme, Ruler>> {
  const cat = model().emb(LM.id.cat).slice(0, 8);
  const b = Array.from(table('bU')).sort((x, y) => x - y);
  const lop = [...b.slice(0, 7), b[b.length - 1]];
  return {
    balanced: { absmax: ruler('E', cat, 'absmax'), zero: ruler('E', cat, 'zero') },
    lopsided: { absmax: ruler('bU', lop, 'absmax'), zero: ruler('bU', lop, 'zero') },
  };
}

export interface FilePart {
  name: string;
  /** how many numbers in it are rounded with the bits; 0 for the parts that never shrink */
  numbers: number;
  bytes: number;
}

const GROUPS: readonly (readonly [string, readonly LM.PartName[]])[] = [
  ['Token and position tables', ['E', 'P']],
  ['Attention tables', ['Wq', 'Wk', 'Wv', 'Wo']],
  ['Thinking layer', ['W1', 'b1', 'W2', 'b2']],
  ['Output table', ['U', 'bU']],
];

/** The five settings: vector width, highlighters, switches, text length, dictionary size. */
export const SETTINGS = [LM.D, LM.NH, LM.HID, LM.T, LM.V] as const;

/** Everything needed to run the model, as blocks of one file, with the tables stored at `bits` per number. */
export function fileParts(bits: number): FilePart[] {
  const m = model();
  return [
    // a file of rounded tables also keeps the gap between marks of each table, as a 32-bit number
    bits > 8
      ? { name: 'Settings', numbers: 0, bytes: SETTINGS.length * 4 }
      : { name: 'Settings and gaps', numbers: 0, bytes: (SETTINGS.length + Object.keys(m.off).length) * 4 },
    // the letters of each word, and one byte to say where it ends
    { name: 'Dictionary', numbers: 0, bytes: LM.vocab.reduce((n, w) => n + w.length + 1, 0) },
    ...GROUPS.map(([name, keys]) => {
      const numbers = keys.reduce((n, k) => n + m.sz[k], 0);
      return { name, numbers, bytes: bytes(numbers, bits) };
    }),
  ];
}

export const PLUG = { bits: 4, rank: 2, steps: 300 } as const;

/** A fresh rank 2 plug-in on the 4-bit model, with its trainer. The same recipe as in the lesson Fine-tuning. */
export function plug(base: LM.Model = shrunk(PLUG.bits)): { model: LM.Model; trainer: LM.Trainer } {
  return loraRun(base, PLUG.rank, LM.shipLibrary());
}
