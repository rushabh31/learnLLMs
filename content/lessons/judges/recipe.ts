/** What the lesson "judges" computes. No DOM: its figures and tests/unit/lessons/judges.test.ts run the same code. */
import * as LM from '@/model/engine';
import { quantModel } from '@/visuals/quant';
import { tuner } from '@/visuals/recipes';
import { model } from '@/visuals/shared';

/* ---------- ratings ---------- */

export const START = 1000;
export const K = 32;

/** The chance a player rated `a` beats a player rated `b`. */
export const expected = (a: number, b: number): number => 1 / (1 + 10 ** ((b - a) / 400));

/** One vote: moves points from the loser to the winner, in place. Returns how many. */
export function vote(r: number[], winner: number, loser: number): number {
  const d = K * (1 - expected(r[winner], r[loser]));
  r[winner] += d;
  r[loser] -= d;
  return d;
}

/** The standard error of a win rate p measured on n votes. */
export const se = (p: number, n: number): number => Math.sqrt((p * (1 - p)) / n);

export const VOTES = [10, 20, 50, 100, 200, 500, 1000] as const;

/* ---------- the three writers ---------- */

let rounded: LM.Model | null = null;
let real: Set<string> | null = null;

/** Who hides behind the letters, best first. */
export const WRITERS = [
  { is: 'our model writing carefully', temp: 0.7, of: model },
  { is: 'the same model writing wildly', temp: 2, of: model },
  { is: 'the model rounded to 2 bits', temp: 1, of: (): LM.Model => (rounded ??= quantModel(model(), 2)) },
] as const;

/** One sentence by writer `i`, as text: from "the", up to 7 more words, stopping at a full stop. */
export function write(i: number, r: LM.Rng): string {
  const w = WRITERS[i];
  return [
    'the',
    ...w
      .of()
      .write(['the'], 7, { rng: r, stop: true, temp: w.temp })
      .map((t) => LM.vocab[t]),
  ].join(' ');
}

/** Two different writers and a sentence from each, drawn from `r`. The order of the draws is part of the recipe. */
export function pair(r: LM.Rng): { who: [number, number]; says: [string, string] } {
  const a = Math.floor(r() * 3);
  let b = Math.floor(r() * 2);
  if (b >= a) b++;
  return { who: [a, b], says: [write(a, r), write(b, r)] };
}

export interface Table {
  ratings: number[];
  wins: number[];
  losses: number[];
  votes: number;
}

export const fresh = (): Table => ({ ratings: [START, START, START], wins: [0, 0, 0], losses: [0, 0, 0], votes: 0 });

/** Record one vote in the table. Returns the points that changed hands. */
export function record(t: Table, winner: number, loser: number): number {
  t.wins[winner]++;
  t.losses[loser]++;
  t.votes++;
  return vote(t.ratings, winner, loser);
}

/**
 * The stand-in crowd: a rule that prefers a sentence found in the library, and flips a coin when both or neither are.
 * Starts from a fresh table and its own seeded dice.
 */
export function crowd(votes: number, seed = 1): Table {
  real ??= new Set(LM.library());
  const r = LM.rng(seed);
  const t = fresh();
  for (let v = 0; v < votes; v++) {
    const { who, says } = pair(r);
    const [first, second] = [real.has(says[0]), real.has(says[1])];
    const firstWins = first === second ? r() < 0.5 : first;
    record(t, who[firstWins ? 0 : 1], who[firstWins ? 1 : 0]);
  }
  return t;
}

/* ---------- the two judges ---------- */

export const EACH = 20;

export interface Panel {
  /** the two models, each both a writer and a judge */
  models: [LM.Model, LM.Model];
  /** the sentences each of them wrote, as token ids with the leading start marker */
  wrote: [number[][], number[][]];
}

let panel: Panel | null = null;
let second: ReturnType<typeof tuner> | null = null;

/** Train the second judge by one nudge. True once it is ready, and judges() costs little. */
export const seat = (): boolean => (second ??= tuner(model(), LM.shipLibrary(), { steps: 300, lr: 0.01, batch: 16, seed: 9 })).step();

export function judges(): Panel {
  if (!panel) {
    while (!seat());
    const models: [LM.Model, LM.Model] = [model(), second!.model];
    const r = LM.rng(2);
    const by = (m: LM.Model): number[][] =>
      Array.from({ length: EACH }, () => [0, LM.id.the, ...m.write(['the'], 7, { rng: r, stop: true })]);
    panel = { models, wrote: [by(models[0]), by(models[1])] };
  }
  return panel;
}

/** A judge's mark for some sentences: the average chance per word it gives them, e^(−loss). Unfinished sentences are left out. */
export function markOf(judge: LM.Model, sents: readonly number[][]): number {
  return Math.exp(-judge.loss(sents.filter((s) => s[s.length - 1] === 0)));
}

/** marks()[judge][writer] */
export function marks(): number[][] {
  const p = judges();
  return p.models.map((j) => p.wrote.map((s) => markOf(j, s)));
}
