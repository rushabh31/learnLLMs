/** Arithmetic exposed by the paper illustrations. */
import * as LM from '@/model/engine';

export const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

export function attentionWorking(fw: LM.Forward, head: number) {
  const t = fw.T - 1;
  const coordinate = head * LM.DH;
  const divisor = Math.sqrt(LM.DH);
  const question = Array.from(fw.q[t].subarray(coordinate, coordinate + LM.DH));
  const keys = fw.k.slice(0, fw.T).map((row) => Array.from(row.subarray(coordinate, coordinate + LM.DH)));
  const products = keys.map((key) => question.map((x, i) => x * key[i]));
  const raw = products.map(sum);
  const scaled = raw.map((x) => x / divisor);
  const peak = Math.max(...scaled);
  const weights = scaled.map((x) => Math.exp(x - peak));
  const total = sum(weights);
  const shares = Array.from(fw.att[head][t].subarray(0, fw.T));
  const values = fw.v.slice(0, fw.T).map((row) => row[coordinate]);
  const mix = shares.map((share, i) => share * values[i]);
  return { question, keys, products, raw, scaled, peak, weights, total, shares, values, mix, result: fw.z[t][coordinate], divisor };
}

export const waveDivisor = (pair: number, width: number): number => 10000 ** ((2 * pair) / width);
export function stampPair(place: number, pair: number, width: number) {
  const divisor = waveDivisor(pair, width);
  const angle = place / divisor;
  return { divisor, angle, sine: Math.sin(angle), cosine: Math.cos(angle) };
}

export function signedNumber(x: number, places = 2): string {
  const magnitude = Math.abs(x);
  const digits = magnitude > 0 ? Math.max(places, 1 - Math.floor(Math.log10(magnitude))) : places;
  return (x < 0 ? '−' : '') + magnitude.toFixed(Math.min(digits, 12));
}
