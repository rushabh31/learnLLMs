/** What the lesson "merge" computes. No DOM: its figures and tests/unit/lessons/merge.test.ts run the same code. */
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

/** How each specialist is trained. The old library is mixed in, so it keeps what it knew. */
export const RECIPE = { steps: 150, lr: 0.003, batch: 24, seed: 9, copies: 8 } as const;

const stories = (who: string, place: string): string[] =>
  ['sat', 'slept', 'lay'].flatMap((verb) => Array.from({ length: 6 }, () => `the ${who} ${verb} on the ${place} .`));

export const SEA: readonly string[] = stories('cat', 'deck');
export const GARDEN: readonly string[] = stories('dog', 'grass');

export const data = (own: readonly string[]): string[] => [...LM.library(), ...Array.from({ length: RECIPE.copies }, () => own).flat()];

export interface Job {
  /** the sea cat and the garden dog */
  models: readonly [LM.Model, LM.Model];
  /** which of the two is training now */
  readonly which: 0 | 1;
  readonly done: boolean;
  readonly nudges: number;
  /** train for up to `n` nudges */
  work(n: number): void;
}

let shared: Job | null = null;

/** The two specialists of this page, trained by whichever figure asks first. */
export function job(): Job {
  if (shared) return shared;
  const models = [model().clone(), model().clone()] as const;
  const trainers = [SEA, GARDEN].map(
    (own, i) => new LM.Trainer(models[i], data(own), { lr: RECIPE.lr, batch: RECIPE.batch, seed: RECIPE.seed }),
  );
  const total = 2 * RECIPE.steps;
  let n = 0;
  return (shared = {
    models,
    get which() {
      return n < RECIPE.steps ? 0 : 1;
    },
    get nudges() {
      return n;
    },
    get done() {
      return n === total;
    },
    work(k) {
      for (let i = 0; i < k && n < total; i++, n++) trainers[n < RECIPE.steps ? 0 : 1].step();
    },
  });
}

type List = Float64Array;

/** The two change lists: specialist minus base, number by number. Only once `job().done`. */
export function lists(): [List, List] {
  const base = model();
  const [a, b] = job().models.map((m) => m.w.map((v, i) => v - base.w[i]));
  return [a, b];
}

/** The base plus a change list. */
export function apply(change: List): LM.Model {
  const base = model();
  return LM.Model.from(base.w.map((v, i) => v + change[i]));
}

/** base + w × τA + w × τB. 0.5 is the plain average of the two models, 1 adds both in full. */
export function mix(w: number): LM.Model {
  const [a, b] = lists();
  return apply(a.map((v, i) => w * (v + b[i])));
}

/** Keep the largest `keep` share of a change list by size, and set the rest to 0. */
export function trim(change: List, keep: number): List {
  const sizes = Array.from(change, Math.abs).sort((x, y) => y - x);
  const least = sizes[Math.floor(change.length * keep) - 1];
  return change.map((v) => (Math.abs(v) >= least ? v : 0));
}

/** Elect the sign of the sum for each number, then take the mean of the changes that have that sign. */
export function vote(a: List, b: List): List {
  return a.map((x, i) => {
    const sign = Math.sign(x + b[i]);
    const agree = [x, b[i]].filter((v) => v !== 0 && Math.sign(v) === sign);
    return agree.length ? agree.reduce((t, v) => t + v, 0) / agree.length : 0;
  });
}

/** Trim both lists, then vote: the three steps of TIES. */
export function ties(keep = 0.5): LM.Model {
  const [a, b] = lists();
  return apply(vote(trim(a, keep), trim(b, keep)));
}

/** Zero each change with chance p and divide the rest by 1 − p: DARE. */
export function drop(change: List, p: number, r: () => number): List {
  return change.map((v) => (r() < p ? 0 : v / (1 - p)));
}

/** The rolls the "Roll again" button cycles through. */
export const SEEDS = [1, 2, 3, 4, 5, 6] as const;

export function dare(seed: number, p = 0.5): LM.Model {
  const [a, b] = lists();
  const r = LM.rng(seed);
  const da = drop(a, p, r);
  const db = drop(b, p, r);
  return apply(da.map((v, i) => v + db[i]));
}

/** How many numbers the two lists pull opposite ways. */
export function clashes(): number {
  const [a, b] = lists();
  return a.filter((v, i) => v * b[i] < 0).length;
}

/** How many of the largest changes hold `share` of a list's squared size. */
export function holding(change: List, share: number): number {
  const sq = Array.from(change, (v) => v * v).sort((x, y) => y - x);
  const total = sq.reduce((t, v) => t + v, 0);
  let sum = 0,
    k = 0;
  while (sum < share * total) sum += sq[k++];
  return k;
}

const dot = (a: List, b: List): number => a.reduce((t, v, i) => t + v * b[i], 0);

/** The angle between two models, each read as one long list of numbers. In radians. */
export function angle(A: LM.Model, B: LM.Model): number {
  return Math.acos(dot(A.w, B.w) / Math.sqrt(dot(A.w, A.w) * dot(B.w, B.w)));
}

/** How much of each model the curved blend takes at t. */
export function curve(t: number, omega: number): [a: number, b: number] {
  return [Math.sin((1 - t) * omega) / Math.sin(omega), Math.sin(t * omega) / Math.sin(omega)];
}

export function slerp(t: number): LM.Model {
  const [A, B] = job().models;
  const [a, b] = curve(t, angle(A, B));
  return LM.Model.from(A.w.map((v, i) => a * v + b * B.w[i]));
}

/** The straight blend at t: ( 1 − t ) × A + t × B. */
export function straight(t: number): LM.Model {
  const [A, B] = job().models;
  return LM.Model.from(A.w.map((v, i) => (1 - t) * v + t * B.w[i]));
}

/** The three things every figure reads off a model: the two new habits, and one nobody taught. */
export const READ = [
  { t: 'cat on deck', who: 'cat', place: 'deck' },
  { t: 'dog on grass', who: 'dog', place: 'grass' },
  { t: 'bird on roof', who: 'bird', place: 'roof' },
] as const;

/** The chances of deck, grass and roof. */
export function read(m: LM.Model): [deck: number, grass: number, roof: number] {
  const [a, b, c] = READ.map((r) => m.next(`the ${r.who} sat on the`)[LM.id[r.place]]);
  return [a, b, c];
}
