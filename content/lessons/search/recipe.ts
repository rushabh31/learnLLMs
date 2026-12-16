/**
 * What the lesson "search" computes. No DOM: its figures and tests/unit/lessons/search.test.ts run the same code.
 * Nothing is trained: the shipped model is asked more than once.
 */
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

/* ---------- the vote ---------- */

export const VOTE = { temp: 1.5, runs: 20000, seed: 8, sizes: [1, 3, 9, 33] } as const;

let hot: number[] | null = null;
/** The chances of the next word after "the cat sat on the", at the careless temperature. */
export function careless(): number[] {
  if (!hot) {
    const f = model().forward(LM.context('the cat sat on the'));
    hot = LM.softmax(f.logits[f.T - 1], VOTE.temp);
  }
  return hot;
}

/** The answer that wins: the most common one, and of two equally common the one that got there first. */
export function winner(answers: readonly number[]): number {
  const counts = new Map<number, number>();
  let best = -1;
  let most = 0;
  for (const a of answers) {
    const c = (counts.get(a) ?? 0) + 1;
    counts.set(a, c);
    if (c > most) {
      most = c;
      best = a;
    }
  }
  return best;
}

/** One vote: n answers, drawn one after another. */
export const answers = (n: number, r: LM.Rng): number[] => Array.from({ length: n }, () => LM.sample(careless(), r));

const many = new Map<number, number>();
/** The share of votes of n that mat wins, over many runs. One answer alone needs no runs: it is the chance of mat. */
export function matWins(n: number): number {
  if (n === 1) return careless()[LM.id.mat];
  let v = many.get(n);
  if (v == null) {
    const r = LM.rng(VOTE.seed);
    let won = 0;
    for (let k = 0; k < VOTE.runs; k++) if (winner(answers(n, r)) === LM.id.mat) won++;
    many.set(n, (v = won / VOTE.runs));
  }
  return v;
}

/* ---------- the checker ---------- */

export const WILD = { temp: 2, maxLen: 7, seed: 31, allowed: [1, 2, 4, 8] } as const;

let real: Set<string> | null = null;
/** The checker: is this a sentence from the library? */
export function passes(sentence: string): boolean {
  return (real ??= new Set(LM.library())).has(sentence);
}

/** One whole sentence, written wildly. */
export function write(r: LM.Rng): string {
  return [
    'the',
    ...model()
      .write(['the'], WILD.maxLen, { rng: r, temp: WILD.temp, stop: true })
      .map((i) => LM.vocab[i]),
  ].join(' ');
}

/** Write until the checker says yes, or the tries run out. The last one is the kept one if it passes. */
export function attempt(allowed: number, r: LM.Rng): string[] {
  const out: string[] = [];
  while (out.length < allowed) {
    out.push(write(r));
    if (passes(out[out.length - 1])) break;
  }
  return out;
}

let one: number | null = null;
/** The chance that one wild sentence passes, exactly: the chances of writing each library sentence, added up. */
export function passRate(): number {
  if (one != null) return one;
  let total = 0;
  for (const s of new Set(LM.library())) {
    const ids = LM.encode(s);
    let p = 1;
    for (let k = 1; k < ids.length; k++) {
      const f = model().forward(LM.context(ids.slice(0, k)));
      p *= LM.softmax(f.logits[f.T - 1], WILD.temp)[ids[k]];
    }
    if (ids[0] === LM.id.the) total += p;
  }
  return (one = total);
}

/* ---------- the arithmetic of the deeper sections ---------- */

/** The chance that at least one of n tries passes, when each passes with chance p. */
export const anyOf = (p: number, n: number): number => 1 - (1 - p) ** n;

/** What try number n adds: all the tries before it failed, and this one passes. */
export const gain = (p: number, n: number): number => p * (1 - p) ** (n - 1);

/** Of the answers a checker keeps, the share that is right. t: it passes a right answer. f: it passes a wrong one. */
export const rightOfKept = (p: number, t: number, f: number): number => (p * t) / (p * t + (1 - p) * f);

/** With n tries and that checker: the chance an answer is kept, and the chance a right one is. */
export function withChecker(p: number, t: number, f: number, n: number): { kept: number; right: number } {
  const kept = anyOf(p * t + (1 - p) * f, n);
  return { kept, right: kept * rightOfKept(p, t, f) };
}
