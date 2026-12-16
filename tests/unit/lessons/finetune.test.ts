/** The numbers the figure ft-dials shows and says in the lesson "finetune". */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { PASSES, dialRun, type DialRun, type Rate } from '../../../content/lessons/finetune/recipe';

const runs = new Map<Rate, DialRun>();
function run(lr: Rate): DialRun {
  let r = runs.get(lr);
  if (!r) {
    runs.set(lr, (r = dialRun(lr)));
    while (r.pass());
  }
  return r;
}
/** "ship / old" after each of the given passes. */
const at = (lr: Rate, passes: number[]): string[] => passes.map((p) => run(lr).ship[p].toFixed(2) + ' / ' + run(lr).old[p].toFixed(2));

describe('passes over the ship stories', () => {
  it('reads every story once a pass', () => {
    expect(LM.shipLibrary()).toHaveLength(52);
  });

  it.each([
    [0.001, ['2.84 / 0.70', '2.07 / 0.70', '1.38 / 0.76', '0.43 / 2.46']],
    [0.005, ['2.84 / 0.70', '0.66 / 1.44', '0.46 / 2.32', '0.37 / 3.10']],
    [0.02, ['2.84 / 0.70', '0.44 / 2.79', '0.41 / 3.26', '0.37 / 3.16']],
  ] as const)('step size %s: both losses after 0, 5, 10 and 60 passes', { timeout: 30_000 }, (lr, expected) => {
    expect(run(lr).ship).toHaveLength(PASSES + 1);
    expect(at(lr, [0, 5, 10, PASSES])).toEqual(expected);
  });

  it('the largest step has the ship by pass 2, and the old library already worse', { timeout: 30_000 }, () => {
    expect(at(0.02, [2])).toEqual(['0.59 / 1.64']);
  });

  it('the story: at the middle step the ship loss flattens by about pass 10, and the old loss goes on rising', { timeout: 30_000 }, () => {
    const { ship, old } = run(0.005);
    const turn = ship.findIndex((x, p) => x - ship[p + 1] < 0.01);
    expect(turn).toBe(10);
    expect(ship[turn] - ship[PASSES]).toBeLessThan(0.1);
    expect(old[PASSES] - old[turn]).toBeGreaterThan(0.5);
  });
});
