/** The numbers the lesson "craft" quotes about our model, and the formula of its advanced section. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import { N, PUPIL, WILD, atLeastOne, bestOf4, diet, distinct, pupil, teach, valid, type Diet } from '../../../content/lessons/craft/recipe';

const lib = LM.library();

describe('what the teacher writes', () => {
  it.each([
    [0.7, 300, 89, 300, 31],
    [1, 299, 104, 300, 45],
    [2, 213, 179, 298, 76],
  ])(
    'at temperature %s: %i true, %i different; best of four %i true, %i different',
    { timeout: 30_000 },
    (T, ok, kinds, bestOk, bestKinds) => {
      const all = teach(T, N);
      expect(all.filter(valid)).toHaveLength(ok);
      expect(distinct(all)).toBe(kinds);
      const best = bestOf4(T, N);
      expect(best.filter(valid)).toHaveLength(bestOk);
      expect(distinct(best)).toBe(bestKinds);
    },
  );
});

describe('the three pupils of the wild teacher', () => {
  const trained = new Map<Diet, LM.Model>();
  const run = (k: Diet): LM.Model => {
    let m = trained.get(k);
    if (!m) {
      const p = pupil(diet(k));
      for (let i = 0; i < PUPIL.steps; i++) p.trainer.step();
      trained.set(k, (m = p.model));
    }
    return m;
  };

  it('read 297, 213 and 300 sentences: the ones with a full stop', { timeout: 30_000 }, () => {
    expect(diet('all')).toHaveLength(300);
    expect((['all', 'checked', 'best'] as const).map((k) => pupil(diet(k)).trainer.data.length)).toEqual([297, 213, 300]);
  });

  it.each([
    ['all', '0.86'],
    ['checked', '0.76'],
    ['best', '0.92'],
  ] as const)('%s: loss %s on the real library', { timeout: 30_000 }, (k, loss) => {
    expect(run(k).loss(lib).toFixed(2)).toBe(loss);
  });

  it('the pattern: checking helps, and favourites lose variety and hurt', { timeout: 60_000 }, () => {
    expect(run('checked').loss(lib)).toBeLessThan(run('all').loss(lib));
    expect(run('best').loss(lib)).toBeGreaterThan(run('all').loss(lib));
    expect(distinct(diet('best'))).toBeLessThan(distinct(diet('all')));
  });

  it('each has a place on top after “the cat sat on the”: mat, except the checked pupil, who says chair', { timeout: 60_000 }, () => {
    const top = (k: Diet): string => LM.top(run(k).next('the cat sat on the'), 1)[0].w;
    for (const k of ['all', 'checked', 'best'] as const) expect(LM.kind(top(k))).toBe('where');
    expect([top('all'), top('checked'), top('best')]).toEqual(['mat', 'chair', 'mat']);
  });

  it('are compared with a teacher whose own loss is 0.70', () => {
    expect(model().loss(lib).toFixed(2)).toBe('0.70');
  });
});

describe('the maths, in full', () => {
  it('P( at least one good ) = 1 − ( 1 − p )ⁿ, against counting every outcome', () => {
    for (const p of [0.1, 0.71, 0.95])
      for (let n = 1; n <= 8; n++) {
        let sum = 0;
        for (let bits = 1; bits < 2 ** n; bits++) {
          let q = 1;
          for (let i = 0; i < n; i++) q *= (bits >> i) & 1 ? p : 1 - p;
          sum += q;
        }
        expect(atLeastOne(p, n)).toBeCloseTo(sum, 12);
      }
  });

  it('works the example: p = 0.71, two tries 92%, four tries 99%', () => {
    const p = teach(WILD, N).filter(valid).length / N;
    expect(p.toFixed(2)).toBe('0.71');
    expect(Math.round(atLeastOne(0.71, 2) * 100)).toBe(92);
    expect(Math.round(atLeastOne(0.71, 4) * 100)).toBe(99);
    expect(Math.round((298 / N) * 100)).toBe(99);
  });
});
