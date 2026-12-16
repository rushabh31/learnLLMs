/**
 * Small training and reading recipes that several lessons share. No DOM: figures and unit tests run the same code.
 */
import * as LM from '../model/engine';

/** A trained copy: clone `base`, train on `sents`. Never changes `base`. In lora mode a plug-in of `rank` (default 2) is added when the copy has none. */
export function tune(base: LM.Model, sents: readonly string[], o: TuneOptions): LM.Model {
  const t = tuner(base, sents, o);
  while (!t.step());
  return t.model;
}

export interface TuneOptions {
  steps: number;
  lr: number;
  batch?: number;
  seed?: number;
  mode?: 'full' | 'lora';
  rank?: number;
}

/** `tune`, one nudge at a time, for a figure that must not freeze the page: step() is true once `model` is ready. */
export function tuner(base: LM.Model, sents: readonly string[], o: TuneOptions): { model: LM.Model; step(): boolean } {
  const m = base.clone();
  if (o.mode === 'lora' && !m.lora) m.addLoRA(o.rank ?? 2);
  const tr = new LM.Trainer(m, sents, { lr: o.lr, batch: o.batch, seed: o.seed, mode: o.mode });
  return {
    model: m,
    step() {
      if (tr.steps < o.steps) tr.step();
      return tr.steps >= o.steps;
    },
  };
}

/** 1 for the last position, 0 elsewhere: the mask that makes backward() nudge only the next-word guess. */
export const lastOnly = (ids: readonly number[]): number[] => ids.map((_, i) => (i === ids.length - 1 ? 1 : 0));

/**
 * Add `scale` × the slope of the miss for `word` (the miss is −ln P(word)) at the last position of `ctx` into `g`.
 * A positive scale makes the word more likely after a descent step (`w -= lr × g`, or `Adam.step(w, g)`), a negative
 * one less likely. In other words `g` gains −scale × the slope of ln P(word). Nothing is nudged here.
 */
export function pushWord(m: LM.Model, ctx: LM.Context, word: number, scale: number, g: Float64Array): void {
  const ids = LM.context(ctx);
  m.backward(
    m.forward(ids),
    ids.map(() => word),
    g,
    null,
    scale,
    lastOnly(ids),
  );
}

/**
 * The most likely whole continuations of `ctx`, keeping `width` candidates at each step, best first (up to `width` of them).
 * width 1 is greedy. A continuation ends at a full stop (included) or after `maxLen` tokens. Each is { ids, p }: the new
 * tokens only, and the chance of all of them together.
 */
export function beam(m: LM.Model, ctx: LM.Context, width: number, maxLen: number = LM.T): { ids: number[]; p: number }[] {
  const start = LM.context(ctx);
  let kept: { ids: number[]; p: number }[] = [{ ids: [], p: 1 }];
  for (let i = 0; i < maxLen; i++) {
    const next: typeof kept = [];
    let grew = false;
    for (const b of kept) {
      if (b.ids.at(-1) === 0) {
        next.push(b);
        continue;
      }
      grew = true;
      for (const t of LM.top(m.next([...start, ...b.ids]), width)) next.push({ ids: [...b.ids, t.i], p: b.p * t.p });
    }
    if (!grew) break;
    kept = next.sort((a, b) => b.p - a.p).slice(0, width);
  }
  return kept;
}

const mostCommon = (counts: Readonly<Record<string, number>>): string => Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];

/** The questions "the <who> <sat|slept|lay> on the" with the library's most common answer, 21 in all. */
export const placeExam: { ctx: string; answer: string; who: string }[] = Object.entries(LM.places).flatMap(([who, counts]) =>
  ['sat', 'slept', 'lay'].map((verb) => ({ ctx: `the ${who} ${verb} on the`, answer: mostCommon(counts), who })),
);

/** For each question, whether the model's top word is the answer. */
export function grade(m: LM.Model, qs: readonly { ctx: string; answer: string }[]): boolean[] {
  return qs.map((q) => LM.top(m.next(q.ctx), 1)[0].w === q.answer);
}
