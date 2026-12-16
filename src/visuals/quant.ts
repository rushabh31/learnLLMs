/**
 * Rounding a model's numbers to a few bits. No DOM: figures and unit tests run the same code.
 * Used by the lessons Shrinking and Careful rounding.
 */
import type * as LM from '../model/engine';

export type Scheme = 'absmax' | 'zero';

/** marks each side of zero for absmax: 2^(bits − 1) − 1. 8 bits: 127. 4 bits: 7. 2 bits: 1. */
export const levels = (bits: number): number => 2 ** (bits - 1) - 1;

/** Bytes to store n numbers at `bits` each, rounded up. */
export const bytes = (n: number, bits: number): number => Math.ceil((n * bits) / 8);

/**
 * Round a list to `bits`. Returns the rounded values, the gap between marks (`scale`) and the whole numbers stored (`q`).
 * absmax: scale = clip × max|w| / levels, q runs from −levels to +levels, `zero` is 0.
 * zero: clip × lowest .. clip × highest is mapped onto 0 .. 2^bits − 1, and `zero` is the q that stands for 0.
 */
export function quantize(
  w: ArrayLike<number>,
  bits: number,
  scheme: Scheme = 'absmax',
  clip = 1,
): { w: Float64Array; q: Int32Array; scale: number; zero: number } {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < w.length; i++) {
    if (w[i] < lo) lo = w[i];
    if (w[i] > hi) hi = w[i];
  }
  let scale: number, zero: number, min: number, max: number;
  if (scheme === 'absmax') {
    max = levels(bits);
    min = -max;
    scale = (clip * Math.max(-lo, hi)) / max || 1;
    zero = 0;
  } else {
    min = 0;
    max = 2 ** bits - 1;
    scale = (clip * (hi - lo)) / max || 1;
    zero = Math.round((-clip * lo) / scale);
  }
  const q = new Int32Array(w.length);
  const out = new Float64Array(w.length);
  for (let i = 0; i < w.length; i++) {
    q[i] = Math.max(min, Math.min(max, Math.round(w[i] / scale) + zero));
    out[i] = (q[i] - zero) * scale;
  }
  return { w: out, q, scale, zero };
}

/** A copy of the model with every one of its 12 tables rounded separately. `clips` gives a clip per table (default 1). */
export function quantModel(
  m: LM.Model,
  bits: number,
  scheme: Scheme = 'absmax',
  clips: Partial<Record<LM.PartName, number>> = {},
): LM.Model {
  const out = m.clone();
  for (const k of Object.keys(m.off) as LM.PartName[]) {
    const a = m.off[k];
    out.w.set(quantize(m.w.subarray(a, a + m.sz[k]), bits, scheme, clips[k] ?? 1).w, a);
  }
  return out;
}

/** Try clips 1, 0.95 … 0.3 for each table in turn (in the engine's table order, keeping earlier choices) and keep the one with the lowest loss on `calib`. */
export function calibrate(m: LM.Model, bits: number, calib: readonly string[]): { model: LM.Model; clips: Record<LM.PartName, number> } {
  const model = m.clone();
  const clips = {} as Record<LM.PartName, number>;
  for (const k of Object.keys(m.off) as LM.PartName[]) {
    const a = m.off[k];
    const table = m.w.subarray(a, a + m.sz[k]);
    let best = Infinity;
    clips[k] = 1;
    for (let c = 100; c >= 30; c -= 5) {
      model.w.set(quantize(table, bits, 'absmax', c / 100).w, a);
      const loss = model.loss(calib);
      if (loss < best) {
        best = loss;
        clips[k] = c / 100;
      }
    }
    model.w.set(quantize(table, bits, 'absmax', clips[k]).w, a);
  }
  return { model, clips };
}
