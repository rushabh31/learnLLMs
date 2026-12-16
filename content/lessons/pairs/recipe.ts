/**
 * The maths and training behind the figures of the lesson "pairs". No DOM: the figures and the unit test run the same code.
 */
import * as LM from '@/model/engine';
import { pushWord } from '@/visuals/recipes';
import { model } from '@/visuals/shared';

export const CTX = 'the cat sat on the';
/** the sentence no pair mentions, and the word we watch in it */
export const BYSTANDER = { ctx: 'the dog sat on the', word: LM.id.rug };
/** the pair used until the reader has made their own */
export const DEFAULT = { chosen: LM.id.sofa, rejected: LM.id.mat };
export const BETA = { firm: 1, loose: 0.2 } as const;
export const RATE = 0.0005;
export const NUDGES = 40;
/** the dice of the first six endings: small seeds draw a near-zero first number, which opens with cat or dog. 19 opens with mat, sofa. */
export const SEED = 19;

/** Six different endings the model writes for CTX: sampled from its chances, repeats skipped. */
export function six(seed: number): number[] {
  const p = model().next(CTX);
  const rng = LM.rng(seed);
  const out = new Set<number>();
  while (out.size < 6) out.add(LM.sample(p, rng));
  return [...out];
}

/** The chance the pair is in the right order, for a given lead. */
export const sigma = (lead: number, beta: number): number => 1 / (1 + Math.exp(-beta * lead));
export const lossAt = (lead: number, beta: number): number => -Math.log(sigma(lead, beta));
/** How hard a pair pushes the chosen score up, and the rejected score down. */
export const pushAt = (lead: number, beta: number): number => beta * (1 - sigma(lead, beta));

export interface DpoRun {
  pol: LM.Model;
  nudges: number;
  /** the chosen word's gain minus the rejected word's */
  lead(): number;
  loss(): number;
  /** the slope of the pair's loss for every number of the model */
  slope(): Float64Array;
  step(): void;
}

/** A copy of the shipped model, ready to be trained on one pair. The shipped model is the leash and never changes. */
export function dpoRun(chosen: number, rejected: number, beta: number): DpoRun {
  const pol = model().clone();
  const ref = model().next(CTX);
  const opt = new LM.Adam(pol.n, RATE);
  const run: DpoRun = {
    pol,
    nudges: 0,
    lead: () => {
      const p = pol.next(CTX);
      return Math.log(p[chosen] / ref[chosen]) - Math.log(p[rejected] / ref[rejected]);
    },
    loss: () => lossAt(run.lead(), beta),
    slope: () => {
      const k = pushAt(run.lead(), beta);
      const g = new Float64Array(pol.n);
      pushWord(pol, CTX, chosen, k, g);
      pushWord(pol, CTX, rejected, -k, g);
      return g;
    },
    step: () => {
      opt.step(pol.w, run.slope());
      run.nudges++;
    },
  };
  return run;
}
