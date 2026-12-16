/** The numbers the lesson "calibrate" quotes about our model, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { calibrate, levels, quantize } from '@/visuals/quant';
import { model } from '@/visuals/shared';
import {
  BITS,
  CALIB,
  INPUT,
  LENGTHS,
  OTHERS,
  agree,
  blind,
  openings,
  share,
  watched,
  zeros,
  type Bits,
} from '../../../content/lessons/calibrate/recipe';

const M = model();
const lib = LM.library();
const CAT = 'the cat sat on the';
const top = (m: LM.Model): LM.TopItem => LM.top(m.next(CAT), 1)[0];
const done = (b: Bits) => {
  const s = watched(b);
  while (s.done < s.total) s.step();
  return s;
};
const at = (m: LM.Model): [string, string] => [top(m).w, (top(m).p * 100).toFixed(0)];

describe('the search', { timeout: 30_000 }, () => {
  it('tries 15 lengths on the first 32 sentences of the library', () => {
    expect(LENGTHS).toHaveLength(15);
    expect(LENGTHS[0]).toBe(1);
    expect(LENGTHS[14]).toBe(0.3);
    expect(CALIB).toEqual(lib.slice(0, 32));
  });

  it('one table at a time gives what calibrate() gives', () => {
    const whole = calibrate(M, 2, CALIB);
    const s = done(2);
    expect(s.clips).toEqual(whole.clips);
    expect(s.model.w).toEqual(whole.model.w);
  });

  it('leaves the shipped model alone', () => {
    const before = Array.from(M.w);
    blind(2);
    done(2);
    expect(Array.from(M.w)).toEqual(before);
  });
});

describe('what it buys', { timeout: 30_000 }, () => {
  it('has the six losses on the whole library', () => {
    expect(BITS.map((b) => blind(b).loss(lib).toFixed(3))).toEqual(['0.729', '0.907', '3.961']);
    expect(BITS.map((b) => done(b).model.loss(lib).toFixed(3))).toEqual(['0.708', '0.738', '0.924']);
    expect(blind(2).loss(lib).toFixed(2)).toBe('3.96');
    expect(done(2).model.loss(lib).toFixed(2)).toBe('0.92');
  });

  it('puts mat back on top at 2 bits', () => {
    expect(top(blind(2)).w).not.toBe('mat');
    expect(at(blind(2))[1]).toBe('4');
    expect(top(blind(2)).p).toBeLessThan(0.05);
    expect(at(done(2).model)).toEqual(['mat', '61']);
    expect(at(blind(3))).toEqual(['mat', '62']);
    expect(at(done(3).model)).toEqual(['mat', '62']);
    expect(at(blind(4))).toEqual(['mat', '59']);
    expect(at(done(4).model)).toEqual(['mat', '55']);
  });

  it('agrees with the unrounded top word in 201 of 231 openings at 2 bits, against 33', () => {
    expect(openings()).toHaveLength(231);
    expect(agree(done(2).model)).toBe(201);
    expect(agree(blind(2))).toBe(33);
  });

  it('keeps the shortest ruler for the output table at 2 bits, which saves numbers from zero', () => {
    expect(done(2).clips.U).toBe(0.3);
    expect(M.sz.U).toBe(688);
    expect(zeros('U', 2, 1)).toBe(637);
    expect(zeros('U', 2, 0.3)).toBeLessThan(637);
    expect(zeros('U', 2, 0.3)).toBe(341);
    expect(done(3).clips.U).toBe(0.7);
    expect(done(4).clips.U).toBe(0.45);
  });
});

describe('the maths, in full', { timeout: 30_000 }, () => {
  it('s = c × m / L and q = clamp( round( w / s ), −L, L ), for every table and every length kept', () => {
    for (const b of BITS) {
      const L = levels(b);
      const search = done(b);
      for (const k of Object.keys(M.off) as LM.PartName[]) {
        const table = M.w.subarray(M.off[k], M.off[k] + M.sz[k]);
        const m = Math.max(...Array.from(table, Math.abs));
        const s = (search.clips[k]! * m) / L;
        table.forEach((w, i) => {
          const q = Math.max(-L, Math.min(L, Math.round(w / s)));
          expect(search.model.w[M.off[k] + i]).toBeCloseTo(q * s, 10);
        });
      }
    }
  });

  it('c is the length with the lowest loss, with the earlier tables already done', () => {
    const m = M.clone();
    let best = Infinity;
    let keep = 0;
    for (const c of LENGTHS) {
      m.w.set(quantize(M.w.subarray(M.off.E, M.off.E + M.sz.E), 2, 'absmax', c).w, M.off.E);
      const l = m.loss(CALIB);
      if (l < best) [best, keep] = [l, c];
    }
    expect(done(2).clips.E).toBe(keep);
  });

  it('x × w = ( x × k ) × ( w / k )', () => {
    for (const k of [2, 7, 20]) expect(INPUT * k * (6 / k)).toBeCloseTo(INPUT * 6, 12);
  });
});

describe('the stray number', () => {
  it('is harmless while it is like the others', () => {
    const o = share(0.3, false);
    expect(o.lost).toBe(0);
    expect(o.gap.toFixed(1)).toBe('0.1');
  });

  it('sends seven of the eight to zero when it is far away', () => {
    const o = share(6, false);
    expect(o.gap).toBe(2);
    expect(o.lost).toBe(7);
    expect(o.should.toFixed(2)).toBe('1.00');
    expect(o.answer.toFixed(2)).toBe('0.60');
  });

  it('loses none once the load is shared, and the product has not changed', () => {
    for (let w = 3; w <= 60; w++) {
      const o = share(w / 10, true);
      expect(Math.abs(o.product - INPUT * (w / 10))).toBeLessThan(1e-12);
      expect(o.lost).toBe(0);
    }
    const o = share(6, true);
    expect(o.k).toBeCloseTo(20, 9);
    expect(o.product.toFixed(2)).toBe('0.60');
    expect(o.answer.toFixed(2)).toBe('1.00');
    expect(OTHERS).toHaveLength(7);
  });
});
