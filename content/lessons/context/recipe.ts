/** What the lesson "context" counts. No DOM: the figure and tests/unit/lessons/context.test.ts run the same code. */

/** How many looks one head takes over a text of `n` tokens: each token looks at itself and everything before it. */
export const looks = (n: number): number => (n * (n + 1)) / 2;

/** Heads in GPT-2 small: 12 in each of 12 blocks (its published config). */
export const GPT2_HEADS = 144;
