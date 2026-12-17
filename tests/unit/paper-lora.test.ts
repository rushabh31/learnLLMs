import { describe, expect, it } from 'vitest';
import { project, published, shipRun, sizes } from '../../content/papers/lora/model';
import * as LM from '../../src/model/engine';
import { W } from '../../src/model/weights';

describe('LoRA explainer', () => {
  it('works the two-number plug-in the same way beside the table and folded into it', () => {
    expect(project(1)).toMatchObject({
      ax: 1,
      update: [2, -1],
      split: [4, 0],
      product: [
        [2, -2],
        [-1, 1],
      ],
    });
    expect(project(2)).toMatchObject({ update: [0, 0], split: [2, 2] });
    for (let second = -2; second <= 4; second++) {
      const { split, folded } = project(second);
      expect(split).toEqual(folded);
    }
  });

  it('counts the strips beside a 64 by 64 table, which they match at rank 32', () => {
    expect(sizes(4)).toEqual({ table: 4096, strips: 512 });
    expect(sizes(32)).toEqual({ table: 4096, strips: 4096 });
    expect(sizes(64)).toEqual({ table: 4096, strips: 8192 });
  });

  it('keeps the published Table 4 values, and the ratio the text rounds to 37,000', () => {
    expect(published.full).toEqual({ millions: 175255.8, scores: [73.8, 89.5] });
    expect(published.lora).toEqual({ millions: 4.7, scores: [73.4, 91.7] });
    expect(Math.round(published.full.millions / published.lora.millions / 1000) * 1000).toBe(37_000);
    expect((published.full.scores[0] - published.lora.scores[0]).toFixed(1)).toBe('0.4');
  });

  it('teaches a copy of the course model ship stories and leaves the course model alone', () => {
    const base = LM.Model.from(W);
    const chance = (m: LM.Model, sentence: string, word: string): number => m.next(sentence.split(' '))[LM.id[word]];
    const mat = chance(base, 'the cat sat on the', 'mat');

    const run = shipRun(base);
    expect(run.m.loraSize()).toBe(2 * (16 + LM.vocab.length));
    expect(chance(run.m, 'the cat sat on the', 'mat')).toBe(mat);
    while (!run.step());
    expect(run.done).toBe(true);

    // how far a training run gets differs a little between machines, so only the side of a wide margin is pinned
    expect(chance(run.m, 'the cat slept on the', 'deck')).toBeGreaterThan(0.5);
    expect(chance(base, 'the cat slept on the', 'deck')).toBeLessThan(0.05);
    expect(chance(base, 'the cat sat on the', 'mat')).toBe(mat);
    expect(base.lora).toBeNull();
    run.m.lora = null;
    expect(chance(run.m, 'the cat sat on the', 'mat')).toBe(mat);
  });
});
