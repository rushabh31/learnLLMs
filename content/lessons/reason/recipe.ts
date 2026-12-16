/**
 * The training behind the figure 'rl-group' of the lesson "reason". No DOM: the figure and the unit test run the same code.
 */
import * as LM from '@/model/engine';
import { pushWord } from '@/visuals/recipes';
import { model } from '@/visuals/shared';

export const CTX = 'the cat sat on the';
/** the only word the checker rewards */
export const WANT = LM.id.sofa;
export const G = 8;
export const PASSES = 4;
export const STEP = 0.02;
export const SEED = 5;
export const LIMIT = 0.2;

/** A copy of the shipped model, ready to be trained, and its own dice. */
export interface Run {
  pol: LM.Model;
  rng: LM.Rng;
}

export const start = (): Run => ({ pol: model().clone(), rng: LM.rng(SEED) });

export interface Round {
  /** the word each try said */
  tries: number[];
  /** each try's reward minus the group's average */
  adv: number[];
  mean: number;
  /** whether each attempt hit the limit during at least one pass */
  clipped: boolean[];
  /** sofa's chance before and after the round */
  before: number;
  after: number;
}

export const advantages = (rewards: readonly number[]): number[] => {
  const mean = rewards.reduce((a, b) => a + b, 0) / rewards.length;
  return rewards.map((r) => r - mean);
};

/**
 * One round: G tries from the model as it is, then PASSES plain nudges on those same tries.
 * With `limit` above 0 a try stops pushing once its chance has moved that far in its own direction.
 */
export function round({ pol, rng }: Run, limit: number): Round {
  const old = pol.next(CTX);
  const tries = Array.from({ length: G }, () => LM.sample(old, rng));
  const rewards = tries.map((a): number => (a === WANT ? 1 : 0));
  const adv = advantages(rewards);
  const clipped = tries.map(() => false);
  for (let pass = 0; pass < PASSES; pass++) {
    const p = pol.next(CTX);
    const g = new Float64Array(pol.n);
    tries.forEach((a, i) => {
      const ratio = p[a] / old[a];
      if (limit > 0 && ((adv[i] > 0 && ratio > 1 + limit) || (adv[i] < 0 && ratio < 1 - limit))) {
        clipped[i] = true;
        return;
      }
      if (adv[i] !== 0) pushWord(pol, CTX, a, (adv[i] * ratio) / G, g);
    });
    for (let i = 0; i < pol.n; i++) pol.w[i] -= STEP * g[i];
  }
  return { tries, adv, clipped, mean: rewards.reduce((a, b) => a + b, 0) / G, before: old[WANT], after: pol.next(CTX)[WANT] };
}

/** The first n rounds from a fresh start. */
export function rounds(limit: number, n: number): Round[] {
  const run = start();
  return Array.from({ length: n }, () => round(run, limit));
}
