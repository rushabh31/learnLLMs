/** The rounding helpers, on the shipped model. The lessons Shrinking and Careful rounding quote these numbers. */
import { describe, expect, it } from 'vitest';
import * as LM from '../../src/model/engine';
import { W } from '../../src/model/weights';
import { bytes, calibrate, levels, quantModel, quantize } from '../../src/visuals/quant';

const M = LM.Model.from(W);
const lib = LM.library();
const loss = (m: LM.Model): string => m.loss(lib).toFixed(3);
const CAT = 'the cat sat on the';
const best = (m: LM.Model): LM.TopItem => LM.top(m.next(CAT), 1)[0];

describe('quantize', () => {
  it('counts the marks', () => {
    expect([8, 6, 5, 4, 3, 2].map(levels)).toEqual([127, 31, 15, 7, 3, 1]);
  });

  it('counts bytes, rounded up', () => {
    expect(bytes(3643, 4)).toBe(1822);
    expect(bytes(3643, 8)).toBe(3643);
    expect(bytes(3643, 16)).toBe(7286);
    expect(bytes(3643, 32)).toBe(14572);
  });

  it('moves no number by more than half a gap, with either ruler', () => {
    for (const scheme of ['absmax', 'zero'] as const)
      for (const bits of [8, 4, 3, 2]) {
        const r = quantize(M.w, bits, scheme);
        // the zero-point ruler moves its ends by up to half a gap so that 0 is a mark
        const slack = scheme === 'zero' ? r.scale : r.scale / 2;
        for (let i = 0; i < M.n; i++) expect(Math.abs(M.w[i] - r.w[i])).toBeLessThanOrEqual(slack + 1e-12);
      }
  });

  it('stores whole numbers that give the rounded values back', () => {
    const r = quantize([-0.5, 0, 0.2, 1.5], 4, 'zero');
    expect([...r.q].every((q) => q >= 0 && q <= 15)).toBe(true);
    expect([...r.q].map((q) => (q - r.zero) * r.scale)).toEqual([...r.w]);
    const a = quantize([-1.4, 0.3, 0.7], 3);
    expect([...a.q]).toEqual([-3, 1, 2]);
    expect(a.zero).toBe(0);
  });

  it('a list of zeros stays a list of zeros', () => {
    expect([...quantize([0, 0], 4).w]).toEqual([0, 0]);
    expect([...quantize([0, 0], 4, 'zero').w]).toEqual([0, 0]);
  });
});

describe('quantModel, on the shipped model', () => {
  it('leaves the model it is given alone', () => {
    const before = Float64Array.from(M.w);
    quantModel(M, 2);
    expect(M.w).toEqual(before);
  });

  it('a ruler from the largest size: the loss rises with every bit removed', () => {
    const losses = [8, 6, 5, 4, 3, 2].map((b) => quantModel(M, b).loss(lib));
    expect(loss(M)).toBe('0.696');
    expect(losses.map((x) => x.toFixed(3))).toEqual(['0.696', '0.697', '0.702', '0.729', '0.907', '3.961']);
    for (let i = 1; i < losses.length; i++) expect(losses[i]).toBeGreaterThan(losses[i - 1]);
  });

  it('mat stays on top from 8 bits down to 3', () => {
    for (const b of [8, 6, 5, 4, 3]) expect(best(quantModel(M, b)).w, `${b} bits`).toBe('mat');
    const p = quantModel(M, 4).next(CAT);
    expect((100 * p[LM.id.mat]).toFixed(1)).toBe('58.6');
    expect((100 * p[LM.id.sofa]).toFixed(1)).toBe('22.8');
  });

  it('2 bits collapses', () => {
    const m = quantModel(M, 2);
    expect(best(m).p).toBeLessThan(0.05);
    expect(m.loss(lib)).toBeGreaterThan(Math.log(LM.V));
  });

  it('a ruler from lowest to highest', () => {
    expect([4, 3, 2].map((b) => loss(quantModel(M, b, 'zero')))).toEqual(['0.719', '0.756', '2.398']);
  });
});

describe('calibrate, on the first 32 sentences of the library', () => {
  const calib = lib.slice(0, 32);

  it.each([
    [4, '0.708'],
    // the prototype (p1.ts) printed 0.735 and 0.919: its float loop stopped at 0.35 and never tried 0.3
    [3, '0.738'],
    [2, '0.924'],
  ])('%i bits', (bits, expected) => {
    const c = calibrate(M, bits, calib);
    expect(loss(c.model)).toBe(expected);
    expect(c.model.w).toEqual(quantModel(M, bits, 'absmax', c.clips).w);
    if (bits === 2) {
      expect(best(c.model).w).toBe('mat');
      expect((100 * best(c.model).p).toFixed(1)).toBe('61.4');
    }
  });
});
