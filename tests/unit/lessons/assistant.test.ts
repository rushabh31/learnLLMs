/** The numbers the lesson "assistant" quotes about our model, and the formula of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import { ALL, REPLY, WORDS, graded } from '../../../content/lessons/assistant/recipe';

const M = model();
const ids = LM.seq(WORDS.join(' '));

describe('grading only the reply', () => {
  it('has the seven per-token losses the text lists', () => {
    expect(graded(ALL).per.map((x) => x.toFixed(2))).toEqual(['0.00', '1.58', '1.22', '0.00', '0.00', '0.71', '0.00']);
  });

  it('averages 0.502 on everything and 0.355 on the reply', () => {
    expect(graded(ALL).loss!.toFixed(3)).toBe('0.502');
    expect(graded(REPLY).loss!.toFixed(3)).toBe('0.355');
  });

  it('L = − Σ m ln p / Σ m, by hand, for every one of the 128 masks', () => {
    const f = M.forward(ids.slice(0, -1));
    for (let bits = 1; bits < 128; bits++) {
      const m = WORDS.map((_, t) => (bits >> t) & 1);
      let top = 0;
      let n = 0;
      m.forEach((mt, t) => {
        top -= mt * Math.log(f.probs[t][ids[t + 1]]);
        n += mt;
      });
      expect(graded(m).loss).toBeCloseTo(top / n, 12);
    }
  });

  it('is the engine’s own loss when every mark is 1', () => {
    expect(graded(ALL).loss).toBeCloseTo(M.loss([WORDS.join(' ')]), 12);
  });

  it('counts 0.710 over two positions for the reply, and still gives the question’s “cat” a slope', () => {
    const r = graded(REPLY);
    expect(r.sum.toFixed(3)).toBe('0.710');
    expect(r.count).toBe(2);
    const row = r.g.subarray(M.off.E + LM.id.cat * LM.D, M.off.E + (LM.id.cat + 1) * LM.D);
    expect(row.some((x) => x !== 0)).toBe(true);
    expect(r.moved).toBeGreaterThan(0);
  });

  it('with only the last position marked, the output offsets get p − y of that position and nothing else', () => {
    const f = M.forward(ids.slice(0, -1));
    const { g } = graded([0, 0, 0, 0, 0, 0, 1]);
    for (let c = 0; c < LM.V; c++) expect(g[M.off.bU + c]).toBeCloseTo(f.probs[6][c] - (c === ids[7] ? 1 : 0), 14);
  });

  it('gives no slope at all when nothing is marked', () => {
    const r = graded(ALL.map(() => 0));
    expect(r.loss).toBeNull();
    expect(r.moved).toBe(0);
  });
});
