import { describe, expect, it } from 'vitest';
import { adapters, baseline, project, sizes } from '../../content/papers/lora/numbers';

describe('LoRA explainer', () => {
  it('starts at the frozen output and evaluates the learned update exactly', () => {
    expect(project(1, false).split).toEqual([2, 1]);
    expect(project(1)).toMatchObject({
      ax: 1,
      update: [2, -1],
      split: [4, 0],
      product: [
        [2, -2],
        [-1, 1],
      ],
    });
    expect(project(-2)).toMatchObject({ update: [8, -4], split: [10, -6] });
    expect(project(2)).toMatchObject({ update: [0, 0], split: [2, 2] });
    expect(project(3)).toMatchObject({ update: [-2, 1], split: [0, 4] });
    expect(project(4)).toMatchObject({ update: [-4, 2], split: [-2, 6] });
    for (let second = -2; second <= 4; second++) {
      const { split, folded } = project(second);
      expect(split).toEqual(folded);
    }
  });

  it('breaks even at rank 32 for both projection counts', () => {
    expect(sizes(4, 1)).toEqual({ base: 4096, adapter: 512 });
    expect(sizes(32, 2)).toEqual({ base: 8192, adapter: 8192 });
    expect(sizes(64, 2)).toEqual({ base: 8192, adapter: 16384 });
  });

  it('keeps the published Table 4 values for each task and budget', () => {
    expect(baseline).toEqual({ millions: 175255.8, scores: [73.8, 89.5] });
    expect(adapters).toEqual([
      { millions: 4.7, scores: [73.4, 91.7] },
      { millions: 37.7, scores: [74, 91.6] },
    ]);
  });
});
