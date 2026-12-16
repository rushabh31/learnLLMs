/**
 * What the lesson "draw" computes. No DOM: its figures and tests/unit/lessons/draw.test.ts run the same code.
 * The whole "model" knows two pictures, so the best guess of the clean one can be worked out exactly.
 */
import * as LM from '@/model/engine';

const CAT_ART = [
  '................',
  '..#..........#..',
  '..##........##..',
  '..###......###..',
  '..############..',
  '..############..',
  '..##..####..##..',
  '..##..####..##..',
  '..############..',
  '..#####..#####..',
  '..############..',
  '..###.#..#.###..',
  '...##.####.##...',
  '....########....',
  '................',
  '................',
];
const BOAT_ART = [
  '................',
  '.......#........',
  '.......##.......',
  '.......###......',
  '.......####.....',
  '.......#####....',
  '.......######...',
  '.......#######..',
  '.......#........',
  '.......#........',
  '.##############.',
  '..############..',
  '...##########...',
  '....########....',
  '................',
  '................',
];

const dots = (art: string[]): number[] => Array.from(art.join(''), (c) => (c === '#' ? 1 : -1));

/** The two pictures, 256 dots each: +1 is ink, −1 is paper. */
export const CAT = dots(CAT_ART);
export const BOAT = dots(BOAT_ART);
export const PICS = [CAT, BOAT] as const;
export const N = CAT.length;

/** The picture share at the start of each of the 8 cleaning steps, and 1 at the end. */
export const STAGES = [0.02, 0.04, 0.08, 0.15, 0.3, 0.5, 0.75, 0.95, 1] as const;
export const STEPS = STAGES.length - 1;

/** The seed the figures open on: undecided for four steps, then a cat. */
export const SEED = 2;
/** How many different noises the long-run counts are taken over. */
export const RUNS = 200;

export type Prompt = 'none' | 'cat' | 'boat';
/** How likely each picture is before any noise is seen: cat, boat. */
export const PRIORS: Record<Prompt, readonly [number, number]> = { none: [0.5, 0.5], cat: [0.9, 0.1], boat: [0.1, 0.9] };

/** 256 numbers of standard normal noise (Box-Muller, in this order of draws). */
export function noise(seed: number): number[] {
  const r = LM.rng(seed);
  return Array.from({ length: N }, () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()));
}

/** The share of noise s that goes with a share of picture a. */
export const noiseShare = (a: number): number => Math.sqrt(1 - a * a);

/** noisy = a × picture + s × noise */
export function mix(pic: readonly number[], eps: readonly number[], a: number, s = noiseShare(a)): number[] {
  return pic.map((p, i) => a * p + s * eps[i]);
}

/** How many dots of x have the same sign as the picture. */
export const right = (x: readonly number[], pic: readonly number[]): number => x.filter((v, i) => Math.sign(v) === pic[i]).length;

/** d_k = | x − a × P_k |² / ( 2 s² ): how badly picture k explains the noisy square x. */
export function leftovers(x: readonly number[], a: number): [number, number] {
  const s2 = 1 - a * a;
  return PICS.map((p) => x.reduce((sum, v, i) => sum + (v - a * p[i]) ** 2, 0) / (2 * s2)) as [number, number];
}

/** How likely each picture is to be the one under x: softmax of −d_k, with the prior multiplied in. */
export function weigh(x: readonly number[], a: number, prior: readonly [number, number] = PRIORS.none): [number, number] {
  const d = leftovers(x, a);
  return LM.softmax(d.map((v, k) => Math.log(prior[k]) - v)) as [number, number];
}

/** guess = w_1 × P_1 + w_2 × P_2 */
export function guess(w: readonly [number, number]): number[] {
  return CAT.map((c, i) => w[0] * c + w[1] * BOAT[i]);
}

/** One cleaning step, from picture share a to a2: work out the noise the guess implies, and mix again with less of it. */
export function clean(x: readonly number[], g: readonly number[], a: number, a2: number): number[] {
  const s = noiseShare(a);
  const eps = x.map((v, i) => (v - a * g[i]) / s);
  return mix(g, eps, a2);
}

export interface Frame {
  /** the noisy square */
  x: number[];
  /** the model's guess of the clean picture under it */
  guess: number[];
  /** how likely it thinks cat and boat are */
  w: [number, number];
}

/** A whole drawing: STEPS + 1 frames, from pure noise to the finished picture. */
export function run(seed: number, prompt: Prompt = 'none'): Frame[] {
  let x = noise(seed);
  const out: Frame[] = [];
  for (let t = 0; t < STEPS; t++) {
    const w = weigh(x, STAGES[t], PRIORS[prompt]);
    const g = guess(w);
    out.push({ x, guess: g, w });
    x = clean(x, g, STAGES[t], STAGES[t + 1]);
  }
  out.push({ x, guess: x, w: out[STEPS - 1].w });
  return out;
}

/** Which of the two pictures a finished drawing is closest to. */
export const became = (x: readonly number[]): 'cat' | 'boat' => (right(x, CAT) > right(x, BOAT) ? 'cat' : 'boat');

const counted = new Map<Prompt, number>();
/** How many of the first RUNS noises end up as a cat. */
export function catsOf(prompt: Prompt): number {
  let n = counted.get(prompt);
  if (n == null) {
    n = 0;
    for (let seed = 1; seed <= RUNS; seed++) if (became(run(seed, prompt)[STEPS].x) === 'cat') n++;
    counted.set(prompt, n);
  }
  return n;
}

/** The picture shares of the level 3 figure. */
export const SHARES = [0.02, 0.04, 0.08, 0.15, 0.2, 0.3, 0.4, 0.5] as const;
