/**
 * What the lesson "inspect" computes. No DOM: its figures and tests/unit/lessons/inspect.test.ts run the same code.
 * Everything reads the shipped model. Nothing is trained.
 */
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

export const ANIMALS = ['cat', 'dog', 'bird', 'boy'] as const;
export type Animal = (typeof ANIMALS)[number];
const VERBS = ['sat', 'slept', 'lay'];

export const sentence = (who: Animal): string[] => ['the', who, 'sat', 'on', 'the'];

const ran = (who: Animal): LM.Forward => model().forward(LM.context(sentence(who)));

/** The 32 switches of the thinking layer at the blank. */
export function switches(who: Animal): number[] {
  const f = ran(who);
  return Array.from(f.h[f.T - 1]);
}

/** The inner vector at the blank: after the look-back, before the thinking step. */
export function inner(ctx: LM.Context): number[] {
  const f = model().forward(LM.context(ctx));
  return Array.from(f.x1[f.T - 1]);
}

export interface Arrow {
  /** cat mean − dog mean, 16 numbers */
  arrow: number[];
  /** the arrow shrunk to length 1 */
  u: number[];
  length: number;
  /** the reach halfway between the two means */
  middle: number;
}

let found: Arrow | null = null;

/** The "cat, not dog" arrow: the average inner vector of three cat sentences minus that of the same three with a dog. */
export function arrow(): Arrow {
  if (found) return found;
  const mean = (who: Animal): number[] => {
    const m = new Array<number>(LM.D).fill(0);
    for (const v of VERBS) inner(['the', who, v, 'on', 'the']).forEach((x, j) => (m[j] += x / VERBS.length));
    return m;
  };
  const cat = mean('cat');
  const dog = mean('dog');
  const a = cat.map((v, j) => v - dog[j]);
  const length = Math.sqrt(LM.dot(a, a));
  const u = a.map((v) => v / length);
  return (found = { arrow: a, u, length, middle: (LM.dot(cat, u) + LM.dot(dog, u)) / 2 });
}

/** reach = x · u: how far a vector goes along the arrow. */
export const reach = (x: ArrayLike<number>): number => LM.dot(x, arrow().u);

/** erase: x ← x − ( reach − middle ) × u */
export function erased(x: ArrayLike<number>): number[] {
  const { u, middle } = arrow();
  const r = reach(x);
  return Array.from(x, (v, j) => v - (r - middle) * u[j]);
}

/** add: x ← x + k × arrow */
export function added(x: ArrayLike<number>, k: number): number[] {
  const a = arrow().arrow;
  return Array.from(x, (v, j) => v + k * a[j]);
}

/** x with its reach set to `target` and nothing else changed. */
export function moved(x: ArrayLike<number>, target: number): number[] {
  const { u } = arrow();
  const d = target - reach(x);
  return Array.from(x, (v, j) => v + d * u[j]);
}

export type Edit = { kind: 'none' } | { kind: 'erase' } | { kind: 'add'; k: number } | { kind: 'move'; to: number };

/** The next-word chances of a sentence, with the inner vector at the blank edited halfway through the run. */
export function answer(who: Animal, edit: Edit): { p: number[]; reach: number } {
  const ids = LM.context(sentence(who));
  const last = ids.length - 1;
  let at = 0;
  const f = model().forward(ids, {
    patch: (x1, t) => {
      if (t !== last) return;
      if (edit.kind === 'erase') x1.set(erased(x1));
      if (edit.kind === 'add') x1.set(added(x1, edit.k));
      if (edit.kind === 'move') x1.set(moved(x1, edit.to));
      at = reach(x1);
    },
  });
  return { p: f.probs[last], reach: at };
}

/** The loss of a sparse autoencoder on one vector: how far off the rebuild is, plus a price for every switch that is on. */
export function sparseLoss(x: readonly number[], rebuilt: readonly number[], f: readonly number[], lambda: number): number {
  return x.reduce((s, v, j) => s + (v - rebuilt[j]) ** 2, 0) + lambda * f.reduce((s, v) => s + v, 0);
}

/** The reaches of the slider in the level 3 figure. */
export const REACH = { min: -2, max: 4, step: 0.25 } as const;
