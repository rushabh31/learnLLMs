/** The numbers "Why the writer cannot peek" quotes in the lesson "inside". */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';

const SENT = 'the cat sat on the mat';
const f = model().forward(LM.context(SENT));
const SAT = 3; // the start mark is place 0

describe('why the writer cannot peek', () => {
  it('share( t, s ) = 0 when s > t, in both heads, and every row adds up to 1', () => {
    expect(f.att).toHaveLength(LM.NH);
    for (const head of f.att)
      head.forEach((row, t) => {
        row.forEach((share, s) => {
          if (s > t) expect(share).toBe(0);
          else expect(share).toBeGreaterThan(0);
        });
        expect(row.reduce((a, x) => a + x, 0)).toBeCloseTo(1, 12);
      });
  });

  it('reads the shares of sat in the first head', () => {
    expect(LM.vocab[f.ids[SAT]]).toBe('sat');
    const row = Array.from(f.att[0][SAT]);
    expect(row.slice(0, SAT + 1).map((x) => x.toFixed(3))).toEqual(['0.073', '0.054', '0.023', '0.850']);
    expect(f.ids.slice(SAT + 1).map((i) => LM.vocab[i])).toEqual(['on', 'the', 'mat']);
    expect(row.slice(SAT + 1)).toEqual([0, 0, 0]);
  });

  it('marks 7 guesses in one pass over the sentence', () => {
    const ids = LM.seq(SENT + ' .');
    const [, counted] = model().backward(model().forward(ids.slice(0, -1)), ids.slice(1), null, null, 1);
    expect(counted).toBe(7);
  });

  it('gives a place the same guess whatever comes after it', () => {
    const short = model().forward(LM.context('the cat sat'));
    expect(f.probs[SAT]).toEqual(short.probs[SAT]);
  });
});
