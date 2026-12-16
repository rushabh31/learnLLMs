/** What the figure ft-dials computes. No DOM: the figure and tests/unit/lessons/finetune.test.ts run the same code. */
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

export const RATES = [0.001, 0.005, 0.02] as const;
export type Rate = (typeof RATES)[number];
export const PASSES = 60;
/** A quarter of the 52 ship stories, so four nudges read every story once. */
export const BATCH = 13;
export const NUDGES_PER_PASS = 4;
export const SEED = 9;

export interface DialRun {
  /** loss on the ship stories after 0, 1, 2 … passes */
  ship: number[];
  /** loss on the old library after 0, 1, 2 … passes */
  old: number[];
  /** read the ship stories once more; false once all the passes are done */
  pass(): boolean;
}

/** Full fine-tuning of a copy of the shipped model at one step size, measured after every pass. */
export function dialRun(lr: Rate): DialRun {
  const m = model().clone();
  const ship = LM.shipLibrary();
  const lib = LM.library();
  const tr = new LM.Trainer(m, ship, { lr, batch: BATCH, seed: SEED });
  const run: DialRun = {
    ship: [m.loss(ship)],
    old: [m.loss(lib)],
    pass() {
      if (run.ship.length > PASSES) return false;
      for (let k = 0; k < NUDGES_PER_PASS; k++) tr.step();
      run.ship.push(m.loss(ship));
      run.old.push(m.loss(lib));
      return run.ship.length <= PASSES;
    },
  };
  return run;
}
