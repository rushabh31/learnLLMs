/** What the lesson "craft" computes. No DOM: its figures and tests/unit/lessons/craft.test.ts run the same code. */
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

export const N = 300;
export const TEACH_SEED = 21;
export const BEST_SEED = 22;
/** The temperature of the teacher whose sentences the pupils read. */
export const WILD = 2;

function write(temp: number, r: LM.Rng): string {
  const ids = model().write(['the'], 7, { rng: r, temp, stop: true });
  return 'the ' + ids.map((i) => LM.vocab[i]).join(' ');
}

/** n sentences from the teacher: the shipped model, rolling its dice at one temperature. */
export function teach(temp: number, n: number, seed = TEACH_SEED): string[] {
  const r = LM.rng(seed);
  return Array.from({ length: n }, () => write(temp, r));
}

let library: Set<string> | null = null;

/** The checker, a rule and not a model: is this one of the sentences of the library? */
export const valid = (s: string): boolean => (library ??= new Set(LM.library())).has(s);

export const distinct = (list: readonly string[]): number => new Set(list).size;

/** The calm teacher's own opinion of a sentence: higher is more to its liking. */
export const score = (s: string): number => -model().loss([s]);

/** n times over: write four, keep the finished one the teacher likes best. */
export function bestOf4(temp: number, n: number, seed = BEST_SEED): string[] {
  const r = LM.rng(seed);
  return Array.from(
    { length: n },
    () =>
      Array.from({ length: 4 }, () => write(temp, r))
        .filter((s) => s.endsWith('.'))
        .map((s) => [score(s), s] as const)
        .sort((a, b) => b[0] - a[0])[0]?.[1] ?? 'the cat sat on the mat .',
  );
}

export type Diet = 'all' | 'checked' | 'best';

const diets = new Map<Diet, string[]>();

/** The sentences each pupil is given. */
export function diet(kind: Diet): string[] {
  let d = diets.get(kind);
  if (!d) {
    const all = teach(WILD, N);
    diets.set(kind, (d = kind === 'all' ? all : kind === 'checked' ? all.filter(valid) : bestOf4(WILD, N)));
  }
  return d;
}

export const PUPIL = { seed: 4, lr: 0.02, batch: 24, steps: 400 } as const;

/** A brand-new model and its trainer, on the sentences that end with a full stop and fit in what it reads at once. */
export function pupil(sentences: readonly string[]): { model: LM.Model; trainer: LM.Trainer } {
  const data = sentences.filter((s) => s.endsWith('.') && s.split(' ').length <= LM.T);
  const m = new LM.Model(PUPIL.seed);
  return { model: m, trainer: new LM.Trainer(m, data, { lr: PUPIL.lr, batch: PUPIL.batch, seed: PUPIL.seed }) };
}

/** The chance that at least one of n tries is good, when each is good with chance p. */
export const atLeastOne = (p: number, n: number): number => 1 - (1 - p) ** n;
