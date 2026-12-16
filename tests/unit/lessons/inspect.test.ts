/** The numbers the lesson "inspect" quotes about our model, and the formulas of its deeper sections. */
import { describe, expect, it } from 'vitest';
import * as LM from '@/model/engine';
import { model } from '@/visuals/shared';
import * as R from '../../../content/lessons/inspect/recipe';

const top3 = (p: number[]): string =>
  LM.top(p, 3)
    .map((t) => `${t.w} ${Math.round(t.p * 100)}`)
    .join(', ');
const say = (who: R.Animal, edit: R.Edit): string => top3(R.answer(who, edit).p);
const at = (who: R.Animal): string => R.reach(R.inner(R.sentence(who))).toFixed(2);

describe('the switches at the blank', () => {
  const on = (who: R.Animal): number[] => R.switches(who).flatMap((v, i) => (v > 0 ? [i + 1] : []));
  // the lesson counts switches from 1; the engine counts them from 0
  const row = (shown: number): string[] => R.ANIMALS.map((who) => R.switches(who)[shown - 1].toFixed(1));

  it('has 4 of 32 on for the cat sentence', () => {
    expect(on('cat')).toHaveLength(4);
    expect(R.switches('cat')).toHaveLength(32);
  });

  it('has a cat switch (4), a dog switch (6) and one shared by cat and boy (10)', () => {
    expect(row(4)).toEqual(['3.8', '0.0', '0.0', '0.0']);
    expect(row(6)).toEqual(['0.0', '4.0', '0.0', '0.0']);
    expect(row(10)).toEqual(['2.0', '0.0', '0.0', '3.5']);
  });

  it('turns 4 off and 6 on when the cat becomes a dog', () => {
    expect(on('cat')).toContain(4);
    expect(on('cat')).not.toContain(6);
    expect(on('dog')).toContain(6);
    expect(on('dog')).not.toContain(4);
  });
});

describe('the arrow', () => {
  it('is 3.91 long, and the sentences sit where the lesson says', () => {
    expect(R.arrow().length.toFixed(2)).toBe('3.91');
    expect(R.ANIMALS.map(at)).toEqual(['2.25', '-1.66', '0.09', '1.09']);
    expect(R.arrow().middle.toFixed(2)).toBe('0.29');
  });

  it('gives the model’s own answers when nothing is edited', () => {
    expect(say('cat', { kind: 'none' })).toBe('mat 49, sofa 21, chair 10');
    expect(say('dog', { kind: 'none' })).toBe('rug 50, floor 20, grass 19');
    expect(say('bird', { kind: 'none' })).toBe('roof 51, table 21, chair 18');
    expect(say('boy', { kind: 'none' })).toBe('chair 41, bed 27, sofa 22');
  });

  it('gives cat and dog the same answer once erased, and barely moves the bird', () => {
    expect(say('cat', { kind: 'erase' })).toBe('mat 53, floor 31, rug 5');
    expect(say('dog', { kind: 'erase' })).toBe('mat 53, floor 31, rug 5');
    expect(say('bird', { kind: 'erase' })).toBe('roof 51, table 20, chair 19');
    expect(say('boy', { kind: 'erase' })).toBe('chair 38, bed 25, floor 19');
  });

  it('turns the dog’s answer into the cat’s when added once', () => {
    expect(say('dog', { kind: 'add', k: 0.5 })).toBe('mat 53, floor 31, rug 5');
    expect(say('dog', { kind: 'add', k: 1 })).toBe('mat 49, sofa 21, chair 10');
    expect(say('dog', { kind: 'add', k: 1.5 })).toBe('mat 47, sofa 27, box 13');
  });
});

describe('the edits, worked by hand', () => {
  const x = R.inner(R.sentence('dog'));
  const { arrow, u, length, middle } = R.arrow();

  it('arrow = cat mean − dog mean, and u is that at length 1', () => {
    for (let j = 0; j < LM.D; j++) {
      let a = 0;
      for (const v of ['sat', 'slept', 'lay']) a += (R.inner(`the cat ${v} on the`)[j] - R.inner(`the dog ${v} on the`)[j]) / 3;
      expect(arrow[j]).toBeCloseTo(a, 12);
      expect(u[j]).toBeCloseTo(a / length, 12);
    }
    expect(LM.dot(u, u)).toBeCloseTo(1, 12);
    expect(middle).toBeCloseTo((2.25 - 1.66) / 2, 1);
  });

  it('reach = x · u', () => {
    expect(R.reach(x)).toBeCloseTo(
      x.reduce((s, v, j) => s + v * u[j], 0),
      12,
    );
  });

  it('erase sets the reach to the middle and touches nothing at right angles to u', () => {
    const e = R.erased(x);
    expect(R.reach(e)).toBeCloseTo(middle, 12);
    e.forEach((v, j) => expect(v).toBeCloseTo(x[j] - (R.reach(x) - middle) * u[j], 12));
  });

  it('add is x + k × arrow', () => {
    R.added(x, 0.5).forEach((v, j) => expect(v).toBeCloseTo(x[j] + 0.5 * arrow[j], 12));
  });

  it('moving to a reach lands on it, and moving to its own reach changes nothing', () => {
    expect(R.reach(R.moved(x, 3))).toBeCloseTo(3, 12);
    R.moved(x, R.reach(x)).forEach((v, j) => expect(v).toBeCloseTo(x[j], 12));
  });

  it('the sparse loss is the squared miss plus λ times the sum of the switches', () => {
    expect(R.sparseLoss([1, 2], [1.5, 1], [0, 2, 0.5], 0.1)).toBeCloseTo(0.25 + 1 + 0.1 * 2.5, 12);
  });
});

describe('patching the engine', () => {
  const ids = LM.context(R.sentence('cat'));

  it('changes nothing when the patch does nothing', () => {
    expect(model().forward(ids, { patch: () => {} }).probs).toEqual(model().forward(ids).probs);
  });

  it('cannot be trained on', () => {
    const f = model().forward(ids, { patch: () => {} });
    expect(() => model().backward(f, ids, null, null, 1)).toThrow();
  });

  it('leaves the shipped model alone', () => {
    const before = Array.from(model().w);
    R.answer('dog', { kind: 'add', k: 1 });
    expect(Array.from(model().w)).toEqual(before);
  });
});
