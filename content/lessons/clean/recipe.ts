/** What the lesson "clean" computes and trains. No DOM: its figures and tests/unit/lessons/clean.test.ts run the same code. */
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

export const CAT = 'the cat sat on the';

/* ---------- four libraries, one recipe ---------- */

export const ODD = 'the cat sat on the roof .';
export const COPIES = 60;

export type LibName = 'asIs' | 'copied' | 'copiesOut' | 'noRepeats';

export function library(name: LibName): string[] {
  const lib = LM.library();
  if (name === 'noRepeats') return [...new Set(lib)];
  const copied = [...lib, ...Array<string>(COPIES).fill(ODD)];
  return name === 'copied' ? copied : name === 'copiesOut' ? copied.filter((s) => s !== ODD) : lib;
}

/** The same recipe as tools/train.ts: seed, batch, decay, and big steps first, smaller ones to settle. */
export const TRAIN = { seed: 4, batch: 24, wd: 0.1, steps: 700 } as const;

export interface Run {
  model: LM.Model;
  readonly steps: number;
  /** Do up to n nudges. True once the run is finished. */
  step(n: number): boolean;
}

export function run(sents: readonly string[]): Run {
  const m = new LM.Model(TRAIN.seed);
  const tr = new LM.Trainer(m, sents, { batch: TRAIN.batch, wd: TRAIN.wd, seed: TRAIN.seed });
  return {
    model: m,
    get steps() {
      return tr.steps;
    },
    step(n) {
      for (let i = 0; i < n && tr.steps < TRAIN.steps; i++) {
        const at = tr.steps / TRAIN.steps;
        tr.lr = at < 0.36 ? 0.02 : at < 0.64 ? 0.008 : at < 0.86 ? 0.003 : 0.001;
        tr.step();
      }
      return tr.steps >= TRAIN.steps;
    },
  };
}

/* ---------- how much two texts share ---------- */

/** A sentence as its runs of two words, in order. The full stop counts as a word. */
export function runsOf(text: string): string[] {
  const w = text.trim().split(/\s+/);
  return [...new Set(w.slice(1).map((b, i) => w[i] + ' ' + b))];
}

export interface Overlap {
  shared: number;
  all: number;
  /** shared / all */
  value: number;
}

export function overlap(a: string, b: string): Overlap {
  const A = runsOf(a);
  const B = runsOf(b);
  const shared = A.filter((r) => B.includes(r)).length;
  const all = A.length + B.length - shared;
  return { shared, all, value: shared / all };
}

/* ---------- MinHash ---------- */

/** FNV-1a of the text, then murmur3's finishing mix with the seed folded in, so neighbouring seeds are unrelated. */
function hash(text: string, seed: number): number {
  let x = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) x = Math.imul(x ^ text.charCodeAt(i), 0x01000193);
  x ^= Math.imul(seed + 1, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/** The smallest hash of a text's runs, under each of k hash functions. */
export function fingerprint(text: string, k: number, seed: number): number[] {
  const runs = runsOf(text);
  return Array.from({ length: k }, (_, i) => Math.min(...runs.map((r) => hash(r, seed * 1009 + i))));
}

/** The share of places where two fingerprints agree. */
export function estimate(fa: readonly number[], fb: readonly number[]): number {
  return fa.filter((v, i) => v === fb[i]).length / fa.length;
}

/** How far off an estimate from k hash functions typically is, when the true overlap is J. */
export const typicalMiss = (J: number, k: number): number => Math.sqrt((J * (1 - J)) / k);

export const PAIR = ['the cat sat on the mat .', 'the kitten sat on the mat .'] as const;
export const SIZES = [4, 8, 16, 32, 64] as const;

/* ---------- four filters ---------- */

export const LINES = [
  'the cat sat on the mat .',
  'the cat .',
  'the dog slept on the rug .',
  'sofa the on big ate red mat .',
  'the cat sat on the mat .',
  'the parrot sat on the mast .',
  'bird bird bird bird .',
  'the boy sat on the chair .',
] as const;

/** The second paper of the lesson "Exams", as sentences. */
export const EXAM = [
  'the parrot sat on the mast .',
  'the sailor slept on the hammock .',
  'the captain slept on the hammock .',
  'the ship is big .',
  'the cat ate the fish .',
] as const;

/** A line the shipped model misses by more than this is not language to it. */
export const NOT_LANGUAGE = 6;

export const lossOf = (line: string): number => model().loss([line]);

/** True when the line shares a run of 4 words with any exam question. */
export function inExam(line: string, exam: readonly string[] = EXAM): boolean {
  const w = line.split(/\s+/);
  return w.slice(3).some((_, i) => {
    const four = ` ${w.slice(i, i + 4).join(' ')} `;
    return exam.some((q) => ` ${q} `.includes(four));
  });
}

export const FILTERS = [
  ['short', 'Too short'],
  ['language', 'Not language'],
  ['copy', 'A copy'],
  ['exam', 'In the exam'],
] as const;
export type Filter = (typeof FILTERS)[number][0];

const catches: Record<Filter, (line: string, i: number) => boolean> = {
  short: (line) => line.split(/\s+/).filter((w) => w !== '.').length < 3,
  language: (line) => lossOf(line) > NOT_LANGUAGE,
  copy: (line, i) => LINES.findIndex((l) => l === line) < i,
  exam: (line) => inExam(line),
};

/** For each of the eight lines, the first switched-on filter that removes it, or null if it is kept. */
export function sift(on: ReadonlySet<Filter>): (Filter | null)[] {
  return LINES.map((line, i) => FILTERS.find(([f]) => on.has(f) && catches[f](line, i))?.[0] ?? null);
}
