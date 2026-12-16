/** The numbers the lesson "context" quotes about looking back, and the formula of "Counting looks". */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import { GPT2_HEADS, looks } from '../../../content/lessons/context/recipe';

describe('counting looks', () => {
  it('is n × ( n + 1 ) / 2: the same as adding 1 to n', () => {
    for (let n = 1; n <= 200; n++) expect(looks(n)).toBe(Array.from({ length: n }, (_, i) => i + 1).reduce((a, x) => a + x, 0));
  });

  it('gives the numbers the figure says', () => {
    expect([8, 100, 1000, 10000, 100000].map(looks)).toEqual([36, 5050, 500500, 50005000, 5000050000]);
    expect(Math.round(looks(1000) / looks(8) / 100) * 100).toBe(13900);
    expect(1000 / LM.T).toBe(125);
    expect(GPT2_HEADS).toBe(12 * 12);
  });

  it('is what our model does with a full window', () => {
    const f = model().forward([0, 1, 2, 9, 15, 1, 16, 0]);
    expect(f.T).toBe(LM.T);
    for (const head of f.att) {
      let n = 0;
      head.forEach((row, t) =>
        row.forEach((share, s) => {
          if (s > t) expect(share).toBe(0);
          else {
            expect(share).toBeGreaterThan(0);
            n++;
          }
        }),
      );
      expect(n).toBe(36);
    }
    expect(looks(LM.T) * LM.DH).toBe(288);
    expect(LM.NH * looks(LM.T)).toBe(72);
  });

  it('keeps 32 numbers a token for two heads, 16 if they shared', () => {
    expect(LM.NH * (LM.DH + LM.DH)).toBe(32);
    expect(LM.DH + LM.DH).toBe(16);
  });
});
