/** The numbers the lesson "clean" quotes about our model, and the formulas of its two maths sections. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import {
  CAT,
  EXAM,
  FILTERS,
  LINES,
  NOT_LANGUAGE,
  PAIR,
  SIZES,
  TRAIN,
  estimate,
  fingerprint,
  inExam,
  library,
  lossOf,
  overlap,
  run,
  runsOf,
  sift,
  typicalMiss,
  type LibName,
} from '../../../content/lessons/clean/recipe';

const after = (name: LibName): Record<string, string> => {
  const r = run(library(name));
  r.step(TRAIN.steps);
  return Object.fromEntries(LM.top(r.model.next(CAT), 5).map((t) => [t.w, (t.p * 100).toFixed(0)]));
};

describe('the four libraries', () => {
  it('hold 344, 404, 344 and 127 sentences', () => {
    expect(library('asIs')).toHaveLength(344);
    expect(library('copied')).toHaveLength(404);
    expect(library('noRepeats')).toHaveLength(127);
    // so "Copies removed" trains to the same model as "As it is"
    expect(library('copiesOut')).toEqual(library('asIs'));
  });

  it('as it is: mat 46%, sofa 22%', { timeout: 30_000 }, () => {
    const p = after('asIs');
    expect(Object.keys(p)[0]).toBe('mat');
    expect(p.mat).toBe('46');
    expect(p.sofa).toBe('22');
  });

  it('with 60 copies: roof 71%, mat 14%', { timeout: 30_000 }, () => {
    const p = after('copied');
    expect(Object.keys(p).slice(0, 2)).toEqual(['roof', 'mat']);
    expect(p.roof).toBe('71');
    expect(p.mat).toBe('14');
  });

  it('with every repeat removed: the cat’s five places all get about 20%', { timeout: 30_000 }, () => {
    const p = after('noRepeats');
    expect(Object.keys(p).sort()).toEqual(['box', 'chair', 'floor', 'mat', 'sofa']);
    for (const v of Object.values(p)) expect(Math.abs(Number(v) - 20)).toBeLessThanOrEqual(1);
  });

  it('are trained without touching the shipped model', () => {
    const before = Array.from(model().w);
    run(library('copied')).step(5);
    expect(Array.from(model().w)).toEqual(before);
  });
});

describe('overlap', () => {
  it('cuts the cat sentence into 6 runs', () => {
    expect(runsOf(PAIR[0])).toEqual(['the cat', 'cat sat', 'sat on', 'on the', 'the mat', 'mat .']);
  });

  it('is shared runs over all runs', () => {
    expect(overlap(PAIR[0], PAIR[0])).toEqual({ shared: 6, all: 6, value: 1 });
    expect(overlap(PAIR[0], PAIR[1])).toEqual({ shared: 4, all: 8, value: 0.5 });
    expect(overlap(PAIR[0], 'the dog slept on the sofa .')).toEqual({ shared: 1, all: 11, value: 1 / 11 });
  });

  it('loses 2 of the 6 runs to any one swapped word', () => {
    for (const b of [PAIR[1], 'the cat slept on the mat .', 'the cat sat on the rug .']) expect(overlap(PAIR[0], b).value).toBe(0.5);
  });
});

describe('the fingerprint', () => {
  const J = overlap(PAIR[0], PAIR[1]).value;
  const at = (k: number): number[] =>
    Array.from({ length: 200 }, (_, s) => estimate(fingerprint(PAIR[0], k, s), fingerprint(PAIR[1], k, s)));
  const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

  it('of a text and itself agrees everywhere', () => {
    expect(estimate(fingerprint(PAIR[0], 64, 1), fingerprint(PAIR[0], 64, 1))).toBe(1);
  });

  it('gets the same smallest hash with a chance equal to the overlap', () => {
    const all = Array.from({ length: 100 }, (_, s) => estimate(fingerprint(PAIR[0], 64, s), fingerprint(PAIR[1], 64, s)));
    expect(Math.abs(mean(all) - J)).toBeLessThan(0.02);
  });

  it('estimates the overlap: the mean of 200 tries at k = 16 is within 0.03', () => {
    expect(Math.abs(mean(at(16)) - J)).toBeLessThan(0.03);
  });

  it('is typically off by √( J × ( 1 − J ) / k ): 0.125 at 16, half that at 64', () => {
    expect(typicalMiss(J, 16)).toBe(0.125);
    expect(typicalMiss(J, 64)).toBe(0.0625);
    for (const k of SIZES) {
      const spread = Math.sqrt(mean(at(k).map((x) => (x - J) ** 2)));
      expect(Math.abs(spread / typicalMiss(J, k) - 1)).toBeLessThan(0.25);
    }
  });
});

describe('the filters', () => {
  it('put the threshold between the lines that are sentences and the two that are not', () => {
    const loss = LINES.map(lossOf);
    expect(loss.map((x) => x.toFixed(1))).toEqual(['0.5', '4.4', '0.5', '13.9', '0.5', '3.1', '8.9', '0.6']);
    for (const i of [0, 1, 2, 4, 5, 7]) expect(loss[i]).toBeLessThan(NOT_LANGUAGE);
    for (const i of [3, 6]) expect(loss[i]).toBeGreaterThan(NOT_LANGUAGE);
  });

  it('flag only the parrot line as an exam question', () => {
    expect(LINES.filter((l) => inExam(l, EXAM))).toEqual(['the parrot sat on the mast .']);
  });

  it('each remove their own lines', () => {
    expect(sift(new Set(['short']))).toEqual([null, 'short', null, null, null, null, null, null]);
    expect(sift(new Set(['language']))).toEqual([null, null, null, 'language', null, null, 'language', null]);
    expect(sift(new Set(['copy']))).toEqual([null, null, null, null, 'copy', null, null, null]);
    expect(sift(new Set(['exam']))).toEqual([null, null, null, null, null, 'exam', null, null]);
  });

  it('leave 3 of the 8 lines when all are on', () => {
    expect(sift(new Set(FILTERS.map(([f]) => f))).filter((x) => x === null)).toHaveLength(3);
  });
});
