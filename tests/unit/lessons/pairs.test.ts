/** The numbers the lesson "pairs" quotes about our model, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import { BETA, BYSTANDER, CTX, DEFAULT, NUDGES, SEED, dpoRun, lossAt, pushAt, sigma, six } from '../../../content/lessons/pairs/recipe';

const { chosen, rejected } = DEFAULT;

/** loss, sofa, mat and rug after the dog at 0, 10, 20, 30 and 40 nudges */
function table(beta: number): [string, number, number, number][] {
  const run = dpoRun(chosen, rejected, beta);
  const out: [string, number, number, number][] = [];
  for (let n = 0; n <= NUDGES; n++) {
    if (n % 10 === 0) {
      const p = run.pol.next(CTX);
      const pc = (x: number): number => Math.round(x * 100);
      out.push([run.loss().toFixed(2), pc(p[chosen]), pc(p[rejected]), pc(run.pol.next(BYSTANDER.ctx)[BYSTANDER.word])]);
    }
    if (n < NUDGES) run.step();
  }
  return out;
}

describe('the endings', () => {
  it('are six different dictionary words, whatever the dice', () => {
    for (let seed = SEED; seed < SEED + 40; seed++) {
      const words = six(seed);
      expect(new Set(words).size).toBe(6);
      for (const i of words) expect(LM.vocab[i]).toBeDefined();
    }
  });

  it('include mat and sofa on the first roll', () => {
    expect(six(SEED)).toEqual(expect.arrayContaining([chosen, rejected]));
  });
});

describe('training on sofa, not mat', () => {
  it('starts at a loss of ln 2: nothing has gained', () => {
    const run = dpoRun(chosen, rejected, BETA.firm);
    expect(run.lead()).toBeCloseTo(0, 12);
    expect(run.loss()).toBeCloseTo(Math.log(2), 12);
  });

  it('goes as the lesson says with the firm leash', () => {
    expect(table(BETA.firm)).toEqual([
      ['0.69', 21, 49, 50],
      ['0.40', 31, 35, 49],
      ['0.19', 43, 21, 48],
      ['0.09', 53, 12, 47],
      ['0.05', 59, 7, 46],
    ]);
  });

  it('goes as the lesson says with the loose leash', () => {
    expect(table(BETA.loose)).toEqual([
      ['0.69', 21, 49, 50],
      ['0.62', 31, 35, 49],
      ['0.54', 44, 20, 48],
      ['0.46', 56, 9, 47],
      ['0.38', 65, 3, 45],
    ]);
  });

  it('puts sofa past mat between 10 and 20 nudges', () => {
    const run = dpoRun(chosen, rejected, BETA.firm);
    const ahead = (): boolean => run.pol.next(CTX)[chosen] > run.pol.next(CTX)[rejected];
    for (let n = 0; n < 10; n++) run.step();
    expect(ahead()).toBe(false);
    for (let n = 0; n < 10; n++) run.step();
    expect(ahead()).toBe(true);
  });

  it('moves the dog’s sentence by more than 3 points in 40 nudges: the story', () => {
    const run = dpoRun(chosen, rejected, BETA.firm);
    for (let n = 0; n < NUDGES; n++) run.step();
    const before = model().next(BYSTANDER.ctx)[BYSTANDER.word];
    expect(before - run.pol.next(BYSTANDER.ctx)[BYSTANDER.word]).toBeGreaterThan(0.03);
  });

  it('has a σ of 0.95 after 40 nudges with the firm leash, and 0.68 with the loose one', () => {
    for (const [beta, want] of [
      [BETA.firm, '0.95'],
      [BETA.loose, '0.68'],
    ] as const) {
      const run = dpoRun(chosen, rejected, beta);
      for (let n = 0; n < NUDGES; n++) run.step();
      expect(sigma(run.lead(), beta).toFixed(2)).toBe(want);
    }
  });

  it('leaves the shipped model alone', () => {
    const before = Array.from(model().w);
    const run = dpoRun(chosen, rejected, BETA.firm);
    run.step();
    expect(Array.from(model().w)).toEqual(before);
  });
});

describe('the formulas', () => {
  it('the slope on the scores is − β (1 − σ) on the chosen word, + β (1 − σ) on the rejected one and 0 elsewhere', () => {
    for (const beta of [BETA.firm, BETA.loose]) {
      const run = dpoRun(chosen, rejected, beta);
      for (let n = 0; n < 7; n++) run.step();
      // the offsets b are added straight onto the scores, so their slope is the slope on the scores
      const g = run.slope().slice(run.pol.off.bU, run.pol.off.bU + LM.V);
      const push = pushAt(run.lead(), beta);
      for (let j = 0; j < LM.V; j++) expect(g[j]).toBeCloseTo(j === chosen ? -push : j === rejected ? push : 0, 10);

      // and the same by finite differences of the loss in the scores themselves
      const ref = model().next(CTX);
      const f = run.pol.forward(LM.context(CTX));
      const loss = (z: ArrayLike<number>): number => {
        const p = LM.softmax(z, 1);
        return lossAt(Math.log(p[chosen] / ref[chosen]) - Math.log(p[rejected] / ref[rejected]), beta);
      };
      for (const j of [chosen, rejected, LM.id.chair]) {
        const up = Array.from(f.logits[f.T - 1]);
        const down = [...up];
        up[j] += 1e-5;
        down[j] -= 1e-5;
        expect((loss(up) - loss(down)) / 2e-5).toBeCloseTo(g[j], 6);
      }
    }
  });

  it('the figure’s numbers: loss and push at a lead of 0 and of 3', () => {
    expect(lossAt(0, 1).toFixed(2)).toBe('0.69');
    expect(pushAt(0, 1).toFixed(2)).toBe('0.50');
    expect(lossAt(3, 1).toFixed(2)).toBe('0.05');
    expect(pushAt(3, 1).toFixed(2)).toBe('0.05');
  });

  it('after 40 nudges the push is a twentieth of β', () => {
    const run = dpoRun(chosen, rejected, BETA.firm);
    for (let n = 0; n < NUDGES; n++) run.step();
    expect(pushAt(run.lead(), BETA.firm).toFixed(2)).toBe('0.05');
  });
});
