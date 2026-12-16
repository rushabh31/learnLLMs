/** The numbers the lesson "reason" quotes about group training on our model. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import { CTX, G, LIMIT, WANT, advantages, round, rounds, start } from '../../../content/lessons/reason/recipe';

const pc = (p: number): number => Math.round(p * 100);
const off = rounds(0, 6);
const on = rounds(LIMIT, 6);
const hits = (rs: typeof off): number[] => rs.map((r) => Math.round(r.mean * G));

describe('a group of tries', () => {
  it('gives +0.875 to the one hit in eight and −0.125 to each of the other seven', () => {
    expect(advantages([0, 0, 1, 0, 0, 0, 0, 0])).toEqual([-0.125, -0.125, 0.875, -0.125, -0.125, -0.125, -0.125, -0.125]);
  });

  it('gives every try 0 when nobody, or everybody, was rewarded', () => {
    expect(advantages(Array<number>(G).fill(0)).every((a) => a === 0)).toBe(true);
    expect(advantages(Array<number>(G).fill(1)).every((a) => a === 0)).toBe(true);
  });

  it('leaves every number of the model unchanged after a round with no hit', () => {
    for (const limit of [0, LIMIT]) {
      const run = start();
      const r = round(run, limit);
      expect(r.mean).toBe(0);
      expect(Array.from(run.pol.w)).toEqual(Array.from(model().w));
    }
  });
});

describe('six rounds', () => {
  it('start from sofa at 21%', () => {
    expect(pc(model().next(CTX)[WANT])).toBe(21);
  });

  it('go as the lesson says with no limit', () => {
    expect(hits(off)).toEqual([0, 1, 4, 8, 7, 8]);
    expect(off.map((r) => pc(r.after))).toEqual([21, 64, 94, 94, 98, 98]);
  });

  it('go as the lesson says with the limit', () => {
    expect(hits(on)).toEqual([0, 1, 2, 4, 5, 7]);
    expect(on.map((r) => pc(r.after))).toEqual([21, 33, 49, 73, 88, 93]);
  });

  it('move sofa further on the first hit without the limit: the story', () => {
    expect(off[1].after).toBeGreaterThan(0.6);
    expect(on[1].after).toBeLessThan(0.4);
  });

  it('never move sofa down', () => {
    for (const r of [...off, ...on]) expect(r.after).toBeGreaterThanOrEqual(r.before);
  });

  it('can carry a try past the limit, because it is only checked between nudges', () => {
    const biggest = (rs: typeof off): string => Math.max(...rs.map((r) => r.after / r.before)).toFixed(2);
    expect(biggest(on)).toBe('1.53');
    expect(biggest(off)).toBe('3.03');
  });

  it('leave the shipped model alone', () => {
    expect(pc(model().next(CTX)[LM.id.mat])).toBe(49);
  });
});
