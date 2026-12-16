/** The numbers the lesson "merge" quotes about our model, and the formulas of its advanced section. */
import { beforeAll, describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { tune } from '@/visuals/recipes';
import { model } from '@/visuals/shared';
import {
  GARDEN,
  RECIPE,
  SEA,
  SEEDS,
  angle,
  apply,
  clashes,
  curve,
  dare,
  data,
  drop,
  holding,
  job,
  lists,
  mix,
  read,
  slerp,
  straight,
  ties,
  trim,
  vote,
} from '../../../content/lessons/merge/recipe';

const M = model();
const before = Array.from(M.w);
/** deck, grass, roof as whole percentages */
const pc = (m: LM.Model): number[] => read(m).map((p) => Math.round(p * 100));
let tA: Float64Array, tB: Float64Array;

beforeAll(() => {
  job().work(2 * RECIPE.steps);
  [tA, tB] = lists();
}, 60_000);

describe('the two specialists', () => {
  it('start from a model that says deck under 1%, grass 19% and roof 51%', () => {
    expect(read(M)[0]).toBeLessThan(0.005);
    expect(pc(M).slice(1)).toEqual([19, 51]);
  });

  it('each learn one thing: deck 86%, grass 72%', () => {
    const [A, B] = job().models;
    expect(job().done).toBe(true);
    expect(pc(A)[0]).toBe(86);
    expect(pc(B)[1]).toBe(72);
  });

  it('are what tune() gives from the same recipe', { timeout: 30_000 }, () => {
    expect(job().models[0].w).toEqual(tune(M, data(SEA), RECIPE).w);
    expect(SEA).toHaveLength(18);
    expect(GARDEN).toHaveLength(18);
  });

  it('leave the shipped model alone', () => {
    expect(Array.from(M.w)).toEqual(before);
  });
});

describe('average and sum', () => {
  it.each([
    [0.6, 1, 45],
    [0.8, 19, 56],
    [0.9, 67, 62],
    [1, 95, 67],
  ])('at %s each: deck %i%%, grass %i%%', (w, deck, grass) => {
    expect(pc(mix(w)).slice(0, 2)).toEqual([deck, grass]);
  });

  it('the plain average has the cat on the deck under 1% of the time, and the dog on the grass 39%', () => {
    expect(read(mix(0.5))[0]).toBeLessThan(0.005);
    expect(pc(mix(0.5))[1]).toBe(39);
  });

  it('both in full leave the bird on the roof at 43%, and the old library almost as easy to guess', () => {
    expect(pc(mix(1))[2]).toBe(43);
    expect(LM.top(mix(1).next('the bird sat on the'), 1)[0].w).toBe('roof');
    expect(mix(1).loss(LM.library()).toFixed(2)).toBe('0.83');
  });
});

describe('when the lists disagree', () => {
  it('they pull opposite ways on 1,494 numbers', () => {
    expect(clashes()).toBe(1494);
  });

  // on purpose: in our model this is worse than adding. A change that reverses the story should fail here.
  it('trim, then vote gives deck 10% and grass 55%, far below adding both', () => {
    expect(pc(ties(0.5)).slice(0, 2)).toEqual([10, 55]);
    expect(read(ties(0.5))[0]).toBeLessThan(read(mix(1))[0]);
  });

  it('it is the mean that hurts: add the two trimmed lists and deck is 89%, add the agreeing changes and it is 94%', () => {
    const [a, b] = [trim(tA, 0.5), trim(tB, 0.5)];
    expect(pc(apply(a.map((v, i) => v + b[i])))[0]).toBe(89);
    const summed = a.map((x, i) => (x * b[i] > 0 ? x + b[i] : vote(Float64Array.of(x), Float64Array.of(b[i]))[0]));
    expect(pc(apply(summed))[0]).toBe(94);
  });

  it('90% of the sea cat’s squared change sits in 1,259 numbers', () => {
    expect(holding(tA, 0.9)).toBe(1259);
  });

  it('keeping only the largest fifth of the sea cat’s list wipes its skill', () => {
    expect(read(apply(trim(tA, 0.2)))[0]).toBeLessThan(0.01);
  });

  it('the six rolls of drop half, scale up', () => {
    expect(SEEDS.map((s) => pc(dare(s))[0])).toEqual([5, 61, 99, 10, 89, 94]);
    expect(SEEDS.map((s) => pc(dare(s))[1])).toEqual([47, 62, 73, 70, 79, 74]);
  });
});

describe('the maths, in full', () => {
  it('cos ω = ( A · B ) / ( |A| × |B| ): the specialists are 13.6° apart', () => {
    const [A, B] = job().models;
    let ab = 0,
      aa = 0,
      bb = 0;
    for (let i = 0; i < M.n; i++) {
      ab += A.w[i] * B.w[i];
      aa += A.w[i] ** 2;
      bb += B.w[i] ** 2;
    }
    const omega = Math.acos(ab / (Math.sqrt(aa) * Math.sqrt(bb)));
    expect(angle(A, B)).toBeCloseTo(omega, 10);
    expect(((omega * 180) / Math.PI).toFixed(1)).toBe('13.6');
  });

  it('at t = 0.5 both a and b are 0.504', () => {
    const [A, B] = job().models;
    const [a, b] = curve(0.5, angle(A, B));
    expect(a.toFixed(3)).toBe('0.504');
    expect(b.toFixed(3)).toBe('0.504');
  });

  it('the curve runs from one specialist to the other and stays within 2 points of the straight line', () => {
    const [A, B] = job().models;
    expect(pc(slerp(0))).toEqual(pc(A));
    expect(pc(slerp(1))).toEqual(pc(B));
    for (let t = 0; t <= 10; t++) {
      const c = read(slerp(t / 10)),
        s = read(straight(t / 10));
      c.forEach((p, i) => expect(Math.abs(p - s[i])).toBeLessThan(0.02));
    }
    expect(pc(slerp(0.5))[1]).toBe(40);
    expect(read(slerp(0.5))[0]).toBeLessThan(0.005);
  });

  it('sign = sign( τA + τB ), then the mean of the τ with that sign', () => {
    const a = Float64Array.of(3, 3, -3, 2, 0),
      b = Float64Array.of(1, -1, 1, 0, -4);
    expect(Array.from(vote(a, b))).toEqual([2, 3, -3, 2, -4]);
  });

  it('τ′ = τ × keep / ( 1 − p )', () => {
    const tau = Float64Array.of(0.5, -0.2, 0.1);
    expect(Array.from(drop(tau, 0.5, () => 0.9))).toEqual([1, -0.4, 0.2]);
    expect(Array.from(drop(tau, 0.5, () => 0.1))).toEqual([0, 0, 0]);
  });
});
