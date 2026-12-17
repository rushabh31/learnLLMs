/** The arithmetic behind the figures: Algorithm 1 on a single parameter, and a race between two real training runs. */
import * as LM from '@/model/engine';

/* ---------- the stepper in "The maths, in full": hand-picked teaching settings ---------- */

export const start = 5;
export const rate = 0.1;
export const guard = 0.00000001;
export const retention = 0.5;

export function trace(slopes: readonly number[], keep = retention) {
  let position = start;
  let signed = 0;
  let squares = 0;
  let empty = 1;
  return slopes.map((slope) => {
    const before = position;
    const oldSigned = signed * keep;
    const oldSquares = squares * keep;
    const fresh = 1 - keep;
    const squared = slope ** 2;
    signed = oldSigned + fresh * slope;
    squares = oldSquares + fresh * squared;
    empty *= keep;
    const filled = 1 - empty;
    const direction = signed / filled;
    const sizeSquared = squares / filled;
    const side = Math.sqrt(sizeSquared);
    const denominator = side + guard;
    const ratio = direction / denominator;
    const amount = rate * ratio;
    position -= amount;
    return {
      before,
      oldSigned,
      oldSquares,
      signed,
      squares,
      empty,
      filled,
      squared,
      direction,
      sizeSquared,
      side,
      denominator,
      ratio,
      amount,
      position,
    };
  });
}

/* ---------- the storyboard: the paper's own settings ---------- */

/** The shares of the old averages that Algorithm 1 suggests keeping. */
export const keep = { average: 0.9, squares: 0.999 } as const;

/**
 * Both of Adam's averages after these slopes, with the start-up correction. A slope is written as the way it says
 * to move (positive is right), so the step points the same way as the average.
 */
export function averages(slopes: readonly number[]): { average: number; size: number; step: number } {
  let m = 0;
  let v = 0;
  for (const g of slopes) {
    m = keep.average * m + (1 - keep.average) * g;
    v = keep.squares * v + (1 - keep.squares) * g * g;
  }
  const average = m / (1 - keep.average ** slopes.length);
  const size = Math.sqrt(v / (1 - keep.squares ** slopes.length));
  return { average, size, step: average / (size + guard) };
}

/** A share of a full step, in words. */
export function inWords(step: number): string {
  const share = Math.abs(step);
  if (share > 0.95) return 'a full step';
  const parts: [number, string][] = [
    [2, 'half'],
    [3, 'a third of'],
    [5, 'a fifth of'],
    [10, 'a tenth of'],
    [20, 'a twentieth of'],
    [100, 'a hundredth of'],
  ];
  const off = (n: number): number => Math.abs(Math.log(share * n));
  const [, word] = parts.reduce((best, part) => (off(part[0]) < off(best[0]) ? part : best));
  return `about ${word} a step`;
}

/** How much of the true average a running average has reached after `n` slopes, when it started at nothing. */
export const filled = (n: number): number => 1 - keep.average ** n;

/* ---------- see it happen: the course model, trained twice ---------- */

/** Kept to 200 so that both copies finish in a few seconds on a mid-range phone. */
export const nudges = 200;
export const every = 25;
export type Rule = 'plain' | 'adam';

/** Two copies of the same fresh course model, one per rule. `step` gives each of them one nudge. */
export function race(lr: number) {
  const library = LM.library();
  const rules: Rule[] = ['plain', 'adam'];
  const runs = rules.map((rule) => {
    const model = new LM.Model(3);
    return { rule, model, trainer: new LM.Trainer(model, library, { rule, lr, seed: 9 }) };
  });
  /** how wrong each copy is, measured on the whole library before training and after every 25 nudges */
  const wrong: Record<Rule, number[]> = { plain: [], adam: [] };
  const measure = (): void => runs.forEach((r) => wrong[r.rule].push(r.model.loss(library)));
  measure();
  let done = 0;
  return {
    lr,
    wrong,
    get done() {
      return done;
    },
    /** One nudge each. Returns true once both have had all their nudges. */
    step(): boolean {
      if (done < nudges) {
        runs.forEach((r) => r.trainer.step());
        if (++done % every === 0) measure();
      }
      return done === nudges;
    },
  };
}

/** A run whose loss stopped being a number is as wrong as a run can be. */
const finite = (x: number): number => (Number.isFinite(x) ? x : Infinity);

/** What a finished race shows, in words. Decided from the numbers, because unstable runs differ between machines. */
export function verdict(wrong: Record<Rule, readonly number[]>): string {
  const plain = finite(wrong.plain[wrong.plain.length - 1]);
  const adam = finite(wrong.adam[wrong.adam.length - 1]);
  if (adam < plain) {
    const by = wrong.adam.findIndex((x) => x <= plain) * every;
    const was = plain.toFixed(2);
    return `Same sentences, same step size. After ${nudges} nudges plain steps are at <b>${was}</b> and Adam is at <b>${adam.toFixed(2)}</b>. Adam had reached ${was} by nudge <b>${by}</b>.`;
  }
  if (plain < finite(wrong.plain[0]))
    return 'This step size is <b>far too big for Adam</b>. It overshoots, and plain steps cope. Adam still needs a sensible step size.';
  return 'This step size is too big for both. Neither copy ends up less wrong than it started.';
}
