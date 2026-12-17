/** The sums and the training run behind the LoRA figures. No DOM: the figures and the unit test share it. */
import { Trainer, shipLibrary, type Model } from '@/model/engine';

/** The two-number plug-in of the maths figures: the frozen table copies the input, A takes the difference. */
export function project(second: number) {
  const ax = 2 - second;
  const effect = [2, -1];
  const product = effect.map((v) => [v, -v]);
  const merged = product.map((row, i) => row.map((v, j) => v + Number(i === j)));
  const update = effect.map((v) => v * ax || 0);
  const input = [2, second];
  const split = input.map((v, i) => v + update[i]);
  const folded = merged.map(([a, b]) => a * input[0] + b * input[1]);
  return { ax, product, merged, update, input, split, folded };
}

/** Numbers in a 64 by 64 table, and in the two strips of a plug-in of this rank beside it. */
export const sizes = (rank: number) => ({ table: 64 * 64, strips: rank * (64 + 64) });

/** Table 4, GPT-3 175B: numbers trained (millions), then validation accuracy on WikiSQL and MNLI-matched. */
export const published = {
  full: { millions: 175255.8, scores: [73.8, 89.5] },
  lora: { millions: 4.7, scores: [73.4, 91.7] },
} as const;

/** A plug-in being trained on ship stories, on a copy of `base`. `step` does one nudge and says when it is finished. */
export function shipRun(base: Model, nudges = 150) {
  const m = base.clone().addLoRA(2);
  const trainer = new Trainer(m, shipLibrary(), { mode: 'lora', seed: 9 });
  return {
    m,
    nudges,
    get done() {
      return trainer.steps >= nudges;
    },
    step(): boolean {
      if (trainer.steps < nudges) trainer.step();
      return trainer.steps >= nudges;
    },
  };
}
