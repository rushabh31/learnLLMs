/** What the lesson "assistant" computes. No DOM: its figure and tests/unit/lessons/assistant.test.ts run the same code. */
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

/** The seven tokens that are guessed one after another. */
export const WORDS = ['the', 'cat', 'sat', 'on', 'the', 'mat', '.'] as const;
/** 1 for the tokens of the reply, "mat ." */
export const REPLY: readonly number[] = [0, 0, 0, 0, 0, 1, 1];
export const ALL: readonly number[] = WORDS.map(() => 1);

/** The loss with a mark on every position: each token's own miss, their average over the marked ones, and the slope. */
export function graded(mask: readonly number[]): {
  per: number[];
  count: number;
  sum: number;
  /** null when nothing is marked */
  loss: number | null;
  g: Float64Array;
  /** how many of the model's numbers get a slope that is not zero */
  moved: number;
} {
  const M = model();
  const ids = LM.seq(WORDS.join(' '));
  const f = M.forward(ids.slice(0, -1));
  const targets = ids.slice(1);
  const n = mask.reduce((a, b) => a + b, 0);
  const g = new Float64Array(M.n);
  const [sum, count] = M.backward(f, targets, g, null, n ? 1 / n : 0, mask);
  let moved = 0;
  for (const x of g) if (x !== 0) moved++;
  return { per: targets.map((y, t) => -Math.log(f.probs[t][y])), count, sum, loss: count ? sum / count : null, g, moved };
}
