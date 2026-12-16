/** What the lesson "exam" computes. No DOM: its figures and tests/unit/lessons/exam.test.ts run the same code. */
import * as LM from '@/model/engine';
import { grade, placeExam, tuner } from '@/visuals/recipes';
import { model } from '@/visuals/shared';

export interface Question {
  ctx: string;
  answer: string;
}
const q = (ctx: string, answer: string): Question => ({ ctx, answer });

export const PAPERS: readonly (readonly Question[])[] = [
  // the exam
  [
    q('the cat sat on the', 'deck'),
    q('the cat slept on the', 'deck'),
    q('the cat lay on the', 'deck'),
    q('the captain stood on the', 'deck'),
    q('the sailor stood on the', 'deck'),
  ],
  // the same subject, other questions
  [
    q('the parrot sat on the', 'mast'),
    q('the sailor slept on the', 'hammock'),
    q('the captain slept on the', 'hammock'),
    q('the ship is', 'big'),
    q('the cat ate the', 'fish'),
  ],
];

/** The exam paper as text to learn from: each question with its answer. */
export const CRAM = PAPERS[0].map((x) => `${x.ctx} ${x.answer} .`);

type Tuner = ReturnType<typeof tuner>;
let pupils: [Tuner, Tuner] | null = null;
const both = (): [Tuner, Tuner] =>
  (pupils ??= [
    tuner(model(), LM.shipLibrary(), { steps: 300, lr: 0.005, batch: 16, seed: 9 }),
    tuner(model(), CRAM, { steps: 150, lr: 0.005, batch: 5, seed: 9 }),
  ]);
const ready = (t: Tuner): LM.Model => {
  while (!t.step());
  return t.model;
};

/** Train the two copies by one nudge. True once both are ready, and reader() and crammer() cost nothing. */
export const study = (): boolean => both().every((t) => t.step());

/** A copy that read the sea stories. Shared: clone it before training. */
export const reader = (): LM.Model => ready(both()[0]);

/** A copy that was shown the five exam questions with their answers, and nothing else. Shared. */
export const crammer = (): LM.Model => ready(both()[1]);

export interface Marked {
  says: string;
  right: boolean;
}

/** The model's answer to each question, and whether it is the right one. */
export function mark(m: LM.Model, qs: readonly Question[]): Marked[] {
  const ok = grade(m, qs);
  return qs.map((x, i) => ({ says: LM.top(m.next(x.ctx), 1)[0].w, right: ok[i] }));
}

export const score = (rows: readonly { right: boolean }[]): number => rows.filter((r) => r.right).length;

/* ---------- the exam with a hole in its library ---------- */

export const STARVED = { kept: 4, seed: 4, steps: 300, lr: 0.02, batch: 24 } as const;
export const FIX = { seed: 5, steps: 150, lr: 0.01, batch: 24 } as const;

/** The pretraining library with all but the first few bird stories taken out. */
export function starvedLibrary(): string[] {
  const lib = LM.library();
  const bird = (s: string): boolean => s.includes('bird');
  return [...lib.filter((s) => !bird(s)), ...lib.filter(bird).slice(0, STARVED.kept)];
}

export interface Run {
  model: LM.Model;
  trainer: LM.Trainer;
  steps: number;
}

/** A fresh model and the trainer that will teach it that library. */
export function starvedRun(): Run {
  const m = new LM.Model(STARVED.seed);
  return { model: m, trainer: new LM.Trainer(m, starvedLibrary(), STARVED), steps: STARVED.steps };
}

/** A copy of `m` and the trainer that will give it more nudges on the whole library, bird stories included. */
export function fixRun(m: LM.Model): Run {
  const copy = m.clone();
  return { model: copy, trainer: new LM.Trainer(copy, LM.library(), FIX), steps: FIX.steps };
}

const finish = (run: Run): LM.Model => {
  while (run.trainer.steps < run.steps) run.trainer.step();
  return run.model;
};
export const starved = (): LM.Model => finish(starvedRun());
export const fixed = (m: LM.Model): LM.Model => finish(fixRun(m));

export { placeExam };

/* ---------- how sure a score is ---------- */

/** The standard error of a share p measured on n questions. */
export const se = (p: number, n: number): number => Math.sqrt((p * (1 - p)) / n);

/** The gap between two models marked on the same questions, and its standard error. */
export function gap(
  first: readonly { right: boolean }[],
  second: readonly { right: boolean }[],
): { b: number; c: number; gap: number; se: number } {
  const n = first.length;
  const b = first.filter((r, i) => r.right && !second[i].right).length;
  const c = first.filter((r, i) => !r.right && second[i].right).length;
  return { b, c, gap: (b - c) / n, se: Math.sqrt(b + c) / n };
}

export const QUESTIONS = [5, 10, 21, 50, 100, 200, 500, 1000, 2000] as const;
