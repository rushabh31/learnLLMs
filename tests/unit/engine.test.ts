import { describe, expect, it } from 'vitest';
import * as LM from '../../src/model/engine';
import { W } from '../../src/model/weights';

const trained = (): LM.Model => LM.Model.from(W);
const CAT = ['the', 'cat', 'sat', 'on', 'the'];

describe('the shipped model', () => {
  it('has the size the lessons talk about', () => {
    expect(LM.V).toBe(43);
    expect(W.length).toBe(3643);
    expect(new LM.Model().n).toBe(3643);
  });

  it('gives a chance to every token, adding up to 1', () => {
    const p = trained().next(CAT);
    expect(p).toHaveLength(LM.V);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });

  it('puts the cat on the mat about half the time (the number quoted all through the course)', () => {
    const top = LM.top(trained().next(CAT), 2);
    expect(top[0].w).toBe('mat');
    expect(Math.round(top[0].p * 100)).toBe(49);
    expect(top[1].w).toBe('sofa');
  });

  it('changes its guess when the animal changes, which is attention at work', () => {
    const best = (who: string): string => LM.top(trained().next(['the', who, 'sat', 'on', 'the']), 1)[0].w;
    expect(new Set(['cat', 'dog', 'bird'].map(best)).size).toBeGreaterThan(1);
  });

  it('ends a finished sentence with a full stop', () => {
    const p = trained().next(['the', 'cat', 'sat', 'on', 'the', 'mat']);
    expect(LM.top(p, 1)[0].w).toBe('.');
  });
});

describe('learning', () => {
  it('computes the same slopes as a direct measurement (gradient check)', () => {
    const m = new LM.Model(3);
    const ids = LM.seq('the cat sat on the mat .');
    const inp = ids.slice(0, -1),
      tgt = ids.slice(1);
    const g = new Float64Array(m.n);
    m.backward(m.forward(inp), tgt, g, null, 1 / tgt.length);
    const lossAt = (): number => m.backward(m.forward(inp), tgt, null, null, 1 / tgt.length)[0] / tgt.length;
    const r = LM.rng(5);
    const eps = 1e-5;
    for (let k = 0; k < 60; k++) {
      const i = Math.floor(r() * m.n);
      const keep = m.w[i];
      m.w[i] = keep + eps;
      const up = lossAt();
      m.w[i] = keep - eps;
      const down = lossAt();
      m.w[i] = keep;
      expect(g[i]).toBeCloseTo((up - down) / (2 * eps), 5);
    }
  });

  it('starts out torn between about 60 words, as the pretraining lesson says', () => {
    const lib = LM.library();
    let seed = 11;
    // the seeds the training lab walks through
    const ppl = Array.from({ length: 11 }, () => Math.exp(new LM.Model((seed = ((seed * 7) % 1009) + 3)).loss(lib)));
    ppl.sort((a, b) => a - b);
    expect(Math.round(ppl[5] / 10) * 10).toBe(60);
  });

  it('lowers the loss when it trains on the library', () => {
    const lib = LM.library();
    const m = new LM.Model(11);
    const before = m.loss(lib);
    const tr = new LM.Trainer(m, lib, { batch: 24, lr: 0.02, seed: 11 });
    for (let i = 0; i < 60; i++) tr.step();
    expect(before).toBeGreaterThan(3.3);
    expect(m.loss(lib)).toBeLessThan(before - 1);
  });

  it('trains only the plug-in in LoRA mode', () => {
    const m = trained().addLoRA(2);
    const frozen = Array.from(m.w);
    const tr = new LM.Trainer(m, LM.shipLibrary(), { mode: 'lora' });
    for (let i = 0; i < 5; i++) tr.step();
    expect(Array.from(m.w)).toEqual(frozen);
    expect(m.loraSize()).toBe(118);
  });
});

describe('helpers', () => {
  it('builds the same library every time', () => {
    expect(LM.library()).toEqual(LM.library());
    expect(LM.library()).toHaveLength(344);
    expect(LM.shipLibrary()).toHaveLength(52);
  });

  it('softmax sharpens when cold and flattens when hot', () => {
    const z = [2, 1, 0];
    expect(LM.softmax(z, 0.3)[0]).toBeGreaterThan(LM.softmax(z, 1)[0]);
    expect(LM.softmax(z, 2.2)[0]).toBeLessThan(LM.softmax(z, 1)[0]);
  });

  it('measures likeness between -1 and 1', () => {
    expect(LM.cos([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(LM.cos([1, 0], [-1, 0])).toBeCloseTo(-1);
  });
});

describe('the slope and the training rules', () => {
  const lib = LM.library();
  const biggest = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
    let d = 0;
    for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
    return d;
  };

  it('slope() of 24 sentences is the sum over four groups of 6, each weighted by its token count', () => {
    const m = new LM.Model(4);
    const sents = lib.slice(0, 24);
    const whole = m.slope(sents);
    const tokens = (ss: string[]): number => ss.reduce((n, s) => n + LM.seq(s).length - 1, 0);
    const sum = new Float64Array(m.n);
    let loss = 0;
    for (let k = 0; k < 24; k += 6) {
      const group = sents.slice(k, k + 6);
      const share = tokens(group) / tokens(sents);
      const part = m.slope(group);
      for (let i = 0; i < m.n; i++) sum[i] += share * part.g[i];
      loss += share * part.loss;
    }
    expect(biggest(whole.g, sum)).toBeLessThan(1e-12);
    expect(whole.loss).toBeCloseTo(loss, 12);
    expect(whole.loss).toBeCloseTo(m.loss(sents), 12);
    expect(m.w).toEqual(new LM.Model(4).w);
  });

  it('four batches of 6 added up are one batch of 24', () => {
    const a = new LM.Model(4);
    const b = new LM.Model(4);
    new LM.Trainer(a, lib, { accum: 4, batch: 6, seed: 4 }).step();
    new LM.Trainer(b, lib, { batch: 24, seed: 4 }).step();
    expect(biggest(a.w, b.w)).toBeLessThan(1e-12);
  });

  it('plain nudges of size 3 blow up within 20 nudges', () => {
    const m = new LM.Model(4);
    const tr = new LM.Trainer(m, lib, { rule: 'plain', lr: 3, seed: 4 });
    let n = 0;
    while (n < 20 && Number.isFinite(tr.step())) n++;
    expect(n, 'nudges before the loss stops being a number').toBe(5);
    expect(Number.isFinite(m.loss(lib))).toBe(false);
  });

  it('the same nudges with a limit on the slope size learn', () => {
    const m = new LM.Model(4);
    const tr = new LM.Trainer(m, lib, { rule: 'plain', lr: 3, clip: 0.5, seed: 4 });
    for (let i = 0; i < 300; i++) tr.step();
    expect(m.loss(lib)).toBeLessThan(0.9);
    expect(m.loss(lib).toFixed(3)).toBe('0.725');
  });

  it('norm is the slope size before any limit', () => {
    const m = new LM.Model(4);
    const tr = new LM.Trainer(m, lib, { seed: 4, clip: 0.01 });
    tr.step();
    expect(tr.norm.toFixed(4)).toBe('1.9553');
  });

  it('the step size can be changed between nudges, for both rules and for a plug-in', () => {
    const plain = new LM.Trainer(new LM.Model(4), lib, { rule: 'plain', lr: 0 });
    const before = Float64Array.from(plain.model.w);
    plain.step();
    expect(plain.model.w).toEqual(before);
    plain.lr = 0.5;
    plain.step();
    expect(plain.model.w).not.toEqual(before);
    const lora = new LM.Trainer(new LM.Model(4).addLoRA(2), lib, { mode: 'lora' });
    lora.lr = 0.007;
    expect(lora.lr).toBe(0.007);
  });
});

describe('patch', () => {
  const m = LM.Model.from(W);
  const cat = LM.context('the cat sat on the');
  const dog = LM.context('the dog sat on the');

  it('a patch that does nothing changes nothing', () => {
    expect(m.forward(cat, { patch: () => undefined }).logits).toEqual(m.forward(cat).logits);
  });

  it('giving the blank of the cat sentence the dog sentence’s x1 gives the dog’s chances', () => {
    const from = m.forward(dog);
    const last = from.T - 1;
    const f = m.forward(cat, {
      patch: (x1, t) => {
        if (t === last) x1.set(from.x1[last]);
      },
    });
    expect(f.probs[last]).toEqual(from.probs[last]);
  });

  it('a patched run cannot be trained', () => {
    const f = m.forward(cat, { patch: () => undefined });
    expect(() => m.backward(f, cat, new Float64Array(m.n), null, 1)).toThrow('a patched run cannot be trained');
  });
});
