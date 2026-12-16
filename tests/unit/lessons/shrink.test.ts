/** The numbers the lesson "shrink" quotes about our model, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { bytes, levels, quantize } from '@/visuals/quant';
import { model } from '@/visuals/shared';
import { BITS, PLUG, RULER_BITS, fileParts, plug, rulerSets, shrunk, table } from '../../../content/lessons/shrink/recipe';

const M = model();
const lib = LM.library();
const CAT = 'the cat sat on the';
const P = (m: LM.Model, w: string): string => (m.next(CAT)[LM.id[w]] * 100).toFixed(0);
const top = (m: LM.Model): LM.TopItem => LM.top(m.next(CAT), 1)[0];

describe('the rounded model', () => {
  it('has the losses the maths section lists, rising with every bit removed', () => {
    expect(M.loss(lib).toFixed(3)).toBe('0.696');
    const losses = BITS.map((b) => shrunk(b).loss(lib));
    expect(losses.map((l) => l.toFixed(3))).toEqual(['0.696', '0.697', '0.702', '0.729', '0.907', '3.961']);
    for (let i = 1; i < losses.length; i++) expect(losses[i]).toBeGreaterThan(losses[i - 1]);
  });

  it('still says mat down to 3 bits', () => {
    for (const b of [8, 6, 5, 4, 3]) expect(top(shrunk(b)).w).toBe('mat');
    expect(P(M, 'mat')).toBe('49');
    expect(P(shrunk(8), 'mat')).toBe('47');
    expect(P(shrunk(6), 'mat')).toBe('53');
    expect(P(shrunk(5), 'mat')).toBe('49');
    expect(P(shrunk(4), 'mat')).toBe('59');
    expect(P(shrunk(3), 'sofa')).toBe('37');
    expect(shrunk(3).next(CAT)[LM.id.chair]).toBeLessThan(0.01);
  });

  it('is gone at 2 bits: no word above 4%, and worse than a blind guess', () => {
    expect((top(shrunk(2)).p * 100).toFixed(0)).toBe('4');
    expect(shrunk(2).loss(lib)).toBeGreaterThan(Math.log(LM.V));
    expect(Math.log(LM.V).toFixed(3)).toBe('3.761');
  });

  it('leaves the shipped model alone', () => {
    const before = Array.from(M.w);
    shrunk(2);
    expect(Array.from(M.w)).toEqual(before);
  });
});

describe('the rulers', () => {
  const sets = rulerSets();

  it('show eight numbers each, the lopsided ones with their table’s lowest and highest', () => {
    const b = Array.from(table('bU'));
    expect(sets.balanced.absmax.values).toEqual(M.emb(LM.id.cat).slice(0, 8));
    expect(sets.lopsided.absmax.values).toHaveLength(8);
    expect(Math.min(...sets.lopsided.absmax.values)).toBe(Math.min(...b));
    expect(Math.max(...sets.lopsided.absmax.values)).toBe(Math.max(...b));
  });

  it('have the gaps the figure says', () => {
    expect(sets.balanced.absmax.gap.toFixed(2)).toBe('0.49');
    expect(sets.balanced.zero.gap.toFixed(2)).toBe('0.40');
    expect(sets.lopsided.absmax.gap.toFixed(2)).toBe('0.29');
    expect(sets.lopsided.zero.gap.toFixed(2)).toBe('0.16');
  });

  it('waste two of the seven marks when a lopsided table gets a centred ruler', () => {
    expect(sets.lopsided.absmax.ticks).toHaveLength(7);
    expect(sets.lopsided.absmax.unused).toBe(2);
    const used = new Set(quantize(table('bU'), RULER_BITS).q);
    expect([-3, -2, -1, 0, 1, 2, 3].filter((q) => !used.has(q))).toEqual([2, 3]);
  });

  it('put every number on a mark of the ruler, at most half a gap away', () => {
    for (const set of Object.values(sets))
      for (const r of Object.values(set))
        r.values.forEach((v, i) => {
          expect(r.ticks.map((t) => t.code)).toContain(r.stored[i]);
          expect(Math.abs(v - r.lands[i])).toBeLessThanOrEqual(r.gap / 2 + 1e-9);
        });
  });
});

describe('the file', () => {
  it('counts 1,822 bytes of tables at 4 bits and 14,572 at 32', () => {
    const tables = (b: number): number => fileParts(b).reduce((n, p) => n + (p.numbers ? p.bytes : 0), 0);
    expect(tables(4)).toBe(1822);
    expect(tables(32)).toBe(14572);
    expect(bytes(M.n, 4)).toBe(1822);
  });

  it('holds every number of the model once', () => {
    expect(fileParts(8).reduce((n, p) => n + p.numbers, 0)).toBe(M.n);
  });

  it('never shrinks the dictionary, and a rounded file also keeps one gap per table', () => {
    const fixed = (b: number): number[] =>
      fileParts(b)
        .slice(0, 2)
        .map((p) => p.bytes);
    expect(fixed(32)).toEqual([20, 218]);
    expect(fixed(16)).toEqual([20, 218]);
    expect(fixed(8)).toEqual([20 + 12 * 4, 218]);
    expect(fixed(4)).toEqual([20 + 12 * 4, 218]);
  });
});

describe('the maths, in full', () => {
  it('q = round( w / s ) stays between −L and L, and no number moves more than s / 2', () => {
    for (const b of BITS) {
      const L = levels(b);
      expect(L).toBe(2 ** (b - 1) - 1);
      const E = table('E');
      const m = Math.max(...Array.from(E, Math.abs));
      const s = m / L;
      E.forEach((w, i) => {
        const q = Math.round(w / s);
        expect(Math.abs(q)).toBeLessThanOrEqual(L);
        expect(shrunk(b).w[M.off.E + i]).toBeCloseTo(q * s, 12);
        expect(Math.abs(w - q * s)).toBeLessThanOrEqual(s / 2 + 1e-12);
      });
    }
  });

  it('works the example: the largest size in E is 1.47, the gap at 4 bits 0.21, half of it 0.105', () => {
    const m = Math.max(...Array.from(table('E'), Math.abs));
    const s = quantize(table('E'), 4).scale;
    expect(m.toFixed(2)).toBe('1.47');
    expect(s.toFixed(2)).toBe('0.21');
    expect((s / 2).toFixed(3)).toBe('0.105');
  });

  it('has its widest ruler on E and its narrowest on b₂, at every number of bits', () => {
    const keys = Object.keys(M.off) as LM.PartName[];
    for (const b of [8, 4, 3, 2]) {
      const gaps = keys.map((k) => quantize(table(k), b).scale);
      expect(keys[gaps.indexOf(Math.max(...gaps))]).toBe('E');
      expect(keys[gaps.indexOf(Math.min(...gaps))]).toBe('b2');
    }
    expect(keys).toHaveLength(12);
  });
});

describe('a plug-in on the 4-bit model', () => {
  const ship = LM.shipLibrary();

  it('learns the ship stories without moving one number of the base', { timeout: 20_000 }, () => {
    const base = shrunk(PLUG.bits);
    const before = Array.from(base.w);
    const { model: m, trainer } = plug();
    expect(m.loss(ship).toFixed(2)).toBe('2.92');
    for (let i = 0; i < PLUG.steps; i++) trainer.step();
    expect(m.loss(ship).toFixed(2)).toBe('0.43');
    expect(P(m, 'deck')).toBe('79');
    expect(Array.from(m.w)).toEqual(before);
    expect(Array.from(base.w)).toEqual(before);
    expect(m.loraSize()).toBe(118);
    expect(ship).toHaveLength(52);
  });

  it('scores a word as z = x₂ · Û + ( x₂ · A ) · B + b̂', () => {
    const { model: m, trainer } = plug();
    for (let i = 0; i < 5; i++) trainer.step();
    const f = m.forward(LM.context(CAT));
    const x2 = f.x2[f.T - 1];
    const l = m.lora!;
    for (let c = 0; c < LM.V; c++) {
      let z = m.w[m.off.bU + c];
      for (let i = 0; i < LM.D; i++) z += x2[i] * m.w[m.off.U + i * LM.V + c];
      for (let r = 0; r < l.r; r++) {
        let xa = 0;
        for (let i = 0; i < LM.D; i++) xa += x2[i] * l.A[i * l.r + r];
        z += xa * l.B[r * LM.V + c];
      }
      expect(f.logits[f.T - 1][c]).toBeCloseTo(z, 10);
    }
  });

  it('reaches the same loss as on the unrounded model, to two places', { timeout: 20_000 }, () => {
    const { model: m, trainer } = plug(M);
    for (let i = 0; i < PLUG.steps; i++) trainer.step();
    expect(m.loss(ship).toFixed(2)).toBe('0.43');
  });
});
