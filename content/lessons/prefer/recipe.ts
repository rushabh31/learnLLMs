/**
 * The maths behind the figures of the lesson "prefer". No DOM: the figures and the unit test run the same code.
 */

export interface Style {
  name: string;
  /** chance of this kind of answer after chat training, before any push */
  start: number;
  /** what the scorer gives this kind of answer */
  score: number;
}

export const STYLES: Style[] = [
  { name: 'Clear', start: 0.35, score: 1.0 },
  { name: 'Rambling', start: 0.25, score: -0.5 },
  { name: 'Curt', start: 0.3, score: -0.2 },
  { name: 'Flattering', start: 0.1, score: 1.6 },
];

const LETTER = 'CRUF';
/** 24 invented votes as [winner, loser], indexes into STYLES: C = Clear, R = Rambling, U = Curt, F = Flattering. One nudge per vote, in this order. */
export const VOTES: readonly (readonly [number, number])[] = 'FR CU FU CR UR FR CU RC FU RU CR FR UR FU CU UC FR CR FU RU UR FU CR FR'
  .split(' ')
  .map((v) => [LETTER.indexOf(v[0]), LETTER.indexOf(v[1])] as const);

/** The contest that is never voted on. */
export const HELD = ['Clear', 'Flattering'] as const;

export const STEP = 0.3;

/** The chance that an answer scored `a` beats one scored `b`. */
export const beats = (a: number, b: number): number => 1 / (1 + Math.exp(b - a));

/** One vote: the winner's score goes up by STEP × (1 − P), the loser's down by the same. Changes `s` in place. */
export function nudge(s: number[], [w, l]: readonly [number, number]): void {
  const d = STEP * (1 - beats(s[w], s[l]));
  s[w] += d;
  s[l] -= d;
}

export const loss = (s: readonly number[]): number => VOTES.reduce((n, [w, l]) => n - Math.log(beats(s[w], s[l])), 0) / VOTES.length;

/** The four scores, in the order of STYLES, after `passes` times through the votes, and the loss on the votes. */
export function fit(passes: number): { scores: number[]; loss: number } {
  const scores = [0, 0, 0, 0];
  for (let i = 0; i < passes; i++) for (const v of VOTES) nudge(scores, v);
  return { scores, loss: loss(scores) };
}

/** How many votes went to the answer that `scores` rates lower. */
export const upsets = (scores: readonly number[]): number => VOTES.filter(([w, l]) => scores[w] < scores[l]).length;
