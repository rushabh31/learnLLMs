/** The numbers the lesson "draw" quotes, and the formulas of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as D from '../../../content/lessons/draw/recipe';

const cat = (seed: number): number[] =>
  D.run(seed)
    .slice(0, D.STEPS)
    .map((f) => Math.round(f.w[0] * 100));

describe('the two pictures', () => {
  it('have 110 and 74 ink dots, and differ in 74 dots', () => {
    expect(D.N).toBe(256);
    expect(D.CAT.filter((v) => v > 0)).toHaveLength(110);
    expect(D.BOAT.filter((v) => v > 0)).toHaveLength(74);
    expect(D.CAT.filter((v, i) => v !== D.BOAT[i])).toHaveLength(74);
  });
});

describe('adding noise', () => {
  it('leaves all, then fewer, of the cat’s dots on the right side', () => {
    const e = D.noise(D.SEED);
    const counts = Array.from({ length: 11 }, (_, k) => D.right(D.mix(D.CAT, e, Math.sqrt(1 - (k / 10) ** 2), k / 10), D.CAT));
    expect(counts).toEqual([256, 256, 256, 256, 253, 245, 227, 205, 188, 168, 117]);
  });

  it('at 100% leaves about half the dots right, for 20 noises', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const n = D.right(D.mix(D.CAT, D.noise(seed), 0, 1), D.CAT);
      expect(Math.abs(n - 128)).toBeLessThanOrEqual(24);
    }
  });
});

describe('cleaning', () => {
  it('takes the runs the lesson shows', () => {
    expect(cat(1)).toEqual([42, 33, 18, 2, 0, 0, 0, 0]);
    expect(cat(2)).toEqual([51, 52, 54, 60, 90, 100, 100, 100]);
    expect(cat(4)).toEqual([53, 57, 66, 85, 100, 100, 100, 100]);
    expect(cat(5)).toEqual([50, 50, 50, 50, 48, 25, 0, 0]);
  });

  it('ends on one of the two pictures, every dot right', () => {
    for (let seed = 1; seed <= D.RUNS; seed++) {
      const x = D.run(seed)[D.STEPS].x;
      expect(Math.max(D.right(x, D.CAT), D.right(x, D.BOAT))).toBe(256);
    }
  });

  it('draws 91 cats from 200 noises, 179 with “a cat” and 16 with “a boat”', () => {
    expect(D.catsOf('none')).toBe(91);
    expect(D.catsOf('cat')).toBe(179);
    expect(D.catsOf('boat')).toBe(16);
  });
});

describe('the maths, in full', () => {
  const eps = D.noise(D.SEED);

  it('a² + s² = 1 at every stage', () => {
    for (const a of D.STAGES) expect(a ** 2 + D.noiseShare(a) ** 2).toBeCloseTo(1, 12);
  });

  it('d_k = | x − a P_k |² / 2s², worked by hand', () => {
    const a = 0.3;
    const x = D.mix(D.CAT, eps, a);
    for (const [k, p] of D.PICS.entries()) {
      let sq = 0;
      for (let i = 0; i < D.N; i++) sq += (x[i] - a * p[i]) ** 2;
      expect(D.leftovers(x, a)[k]).toBeCloseTo(sq / (2 * (1 - a * a)), 9);
    }
  });

  it('the weights are the softmax of −d_k, times the starting chance when there is a prompt', () => {
    const x = D.mix(D.CAT, eps, 0.04);
    const d = D.leftovers(x, 0.04);
    for (const prior of Object.values(D.PRIORS)) {
      const e = d.map((v, k) => prior[k] * Math.exp(Math.min(...d) - v));
      expect(D.weigh(x, 0.04, prior)[0]).toBeCloseTo(e[0] / (e[0] + e[1]), 12);
    }
  });

  it('guess = w₁ P₁ + w₂ P₂, and weights of 1 and 0 give the picture itself', () => {
    expect(D.guess([1, 0])).toEqual(D.CAT);
    expect(D.guess([0, 1])).toEqual(D.BOAT);
    const g = D.guess([0.25, 0.75]);
    g.forEach((v, i) => expect(v).toBeCloseTo(0.25 * D.CAT[i] + 0.75 * D.BOAT[i], 12));
  });

  it('noise = ( x − a × guess ) / s, then x′ = a′ × guess + s′ × noise', () => {
    const x = D.noise(7);
    const g = D.guess([0.6, 0.4]);
    const out = D.clean(x, g, 0.15, 0.3);
    out.forEach((v, i) => expect(v).toBeCloseTo(0.3 * g[i] + Math.sqrt(1 - 0.09) * ((x[i] - 0.15 * g[i]) / Math.sqrt(1 - 0.0225)), 12));
  });

  it('a low picture share leaves it undecided and a high one settles it', () => {
    const at = (a: number): [number, number] => {
      const x = D.mix(D.CAT, eps, a);
      const d = D.leftovers(x, a);
      return [Number((d[1] - d[0]).toFixed(1)), Math.round(D.weigh(x, a)[0] * 100)];
    };
    expect(D.SHARES.map(at)).toEqual([
      [0.1, 52],
      [0.3, 57],
      [1.1, 75],
      [3.6, 97],
      [6.5, 100],
      [15.1, 100],
      [28.9, 100],
      [50.2, 100],
    ]);
  });
});
