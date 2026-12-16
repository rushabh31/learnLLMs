/** Pins every number of our own model that the paper explainer "Attention Is All You Need" and its figures rely on. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import * as LM from '../../src/model/engine';
import { W } from '../../src/model/weights';
import { attentionWorking, signedNumber, stampPair, sum } from '../../content/papers/attention-is-all-you-need/maths';

const M = LM.Model.from(W);
const CAT = 'the cat sat on the';
const ids = LM.context(CAT);
const f = M.forward(ids);
const t = f.T - 1;
const cat = 2;
const animal = f.att[1][t][cat] > f.att[0][t][cat] ? 1 : 0;
const words = (s: string): string[] => s.split(' ');

describe('Attention Is All You Need: our model', () => {
  it('has the sizes the page quotes', () => {
    expect(LM.D).toBe(16);
    expect(LM.NH).toBe(2);
    expect(LM.DH).toBe(8);
    expect(M.n).toBe(3643);
  });

  it('answers mat on the running sentence', () => {
    const [top] = LM.top(M.next(words(CAT)), 1);
    expect(top.w).toBe('mat');
    expect(top.p).toBeGreaterThan(0.48);
    expect(top.p).toBeLessThan(0.5);
  });

  it('has one head that looks at the animal and one that shares its look out', () => {
    expect(t).toBe(5);
    expect(f.att[animal][t][cat]).toBeGreaterThan(0.95);
    expect(Math.max(...f.att[1 - animal][t].subarray(0, t + 1))).toBeLessThan(0.5);
  });

  it('scores cat far above the rest, before and after dividing by the square root', () => {
    const scaled = Array.from(f.sc[animal][t].subarray(0, t + 1));
    const q = (x: Float64Array): Float64Array => x.subarray(animal * LM.DH, (animal + 1) * LM.DH);
    const k = q(f.k[cat]);
    const raw = q(f.q[t]).reduce((sum, x, i) => sum + x * k[i], 0);
    expect(raw).toBeGreaterThan(10);
    expect(raw).toBeLessThan(10.5);
    expect(raw).toBeCloseTo(scaled[cat] * Math.sqrt(LM.DH), 9);
    expect(Math.max(...scaled.filter((_, s) => s !== cat))).toBeLessThan(0);
    LM.softmax(scaled, 1).forEach((p, s) => expect(p).toBeCloseTo(f.att[animal][t][s], 9));
  });

  it('hands the reader almost exactly the list of cat', () => {
    for (let i = animal * LM.DH; i < (animal + 1) * LM.DH; i++) expect(Math.abs(f.z[t][i] - f.v[cat][i])).toBeLessThan(0.1);
  });

  it('cannot tell any order from another once the position stamps are wiped', () => {
    const m = M.clone();
    m.w.fill(0, m.off.P, m.off.P + m.sz.P);
    const perms = (xs: string[]): string[][] =>
      xs.length ? xs.flatMap((x, i) => perms(xs.filter((_, j) => j !== i)).map((rest) => [x, ...rest])) : [[]];
    const all = perms(['the', 'cat', 'sat', 'on']);
    expect(all).toHaveLength(24);
    const ref = m.next(words(CAT));
    for (const p of all) m.next([...p, 'the']).forEach((x, i) => expect(Math.abs(x - ref[i])).toBeLessThan(1e-9));
    // "mat falls to ..." in the figure
    expect(ref[LM.id.mat]).toBeLessThan(M.next(words(CAT))[LM.id.mat]);
  });

  it('can tell them apart with its stamps on', () => {
    expect(LM.top(M.next(words('sat the on cat the')), 1)[0].w).not.toBe(LM.top(M.next(words(CAT)), 1)[0].w);
  });

  // the four orders the aiayn-order figure cycles through (ORDERS in real.ts)
  it.each([CAT, 'sat the on cat the', 'the on sat cat the', 'cat the sat on the'])('has a clear answer for "%s"', (s) => {
    const [first, second] = LM.top(M.next(words(s)), 2);
    expect(first.p - second.p).toBeGreaterThan(0.015);
    if (s === CAT) expect(first.w).toBe('mat');
    else expect(first.w).not.toBe('mat');
  });
});

describe('Attention Is All You Need: the abstract figure', () => {
  const dir = 'content/papers/attention-is-all-you-need/';
  const code = readFileSync(dir + 'published.ts', 'utf8');
  const { sources } = parseYaml(readFileSync(dir + 'paper.yaml', 'utf8')) as { sources: { claim: { quote: string } } };
  const claim = /const CLAIM =\s*'([^']+)'/.exec(code)?.[1];

  it('shows the sentence the source quotes', () => {
    expect(claim).toBe(sources.claim.quote);
  });

  it.each(['network architecture', 'attention mechanisms', 'recurrence', 'convolutions'])('has "%s" in it exactly once', (term) => {
    expect(code).toMatch(new RegExp(`\\[\\s*'${term}',`));
    expect(claim?.split(term)).toHaveLength(2);
  });
});

describe('Attention arithmetic shown on the paper', () => {
  it('reconstructs all six scores, shares and the blended total', () => {
    const work = attentionWorking(f, animal);
    work.raw.forEach((raw, i) => {
      expect(raw).toBeCloseTo(f.sc[animal][t][i] * Math.sqrt(LM.DH), 10);
      expect(work.weights[i] / work.total).toBeCloseTo(work.shares[i], 10);
    });
    expect(sum(work.shares)).toBeCloseTo(1, 10);
    expect(sum(work.mix)).toBeCloseTo(work.result, 10);
  });

  it('reads both projections at the origin and keeps the slowest sine nonzero', () => {
    for (let pair = 0; pair < LM.DH; pair++) {
      const { sine, cosine } = stampPair(0, pair, LM.D);
      expect([sine, cosine]).toEqual([0, 1]);
    }
    const { sine, cosine } = stampPair(3, 0, LM.D);
    expect(sine).toBeCloseTo(0.141, 3);
    expect(cosine).toBeCloseTo(-0.99, 3);
    expect(Number(signedNumber(stampPair(1, LM.DH - 1, LM.D).sine))).toBeGreaterThan(0);
  });
});
