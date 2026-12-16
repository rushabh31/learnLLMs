/**
 * Every formula and every worked number of the "The maths, in full" sections, held against the engine.
 * If one of these fails after retraining (`npm run train -- --write`), the number in the lesson text
 * named in the test has to change with it.
 */
import { describe, expect, it } from 'vitest';
import * as LM from '../../src/model/engine';
import { W } from '../../src/model/weights';
import * as MX from '../../src/visuals/maths';

const M = LM.Model.from(W);
const CAT = LM.context('the cat sat on the');
const f = M.forward(CAT);
const LAST = f.T - 1;
const z = f.logits[LAST];
const p = f.probs[LAST];
const id = LM.id;
/** the head that looks at the animal, found the way src/visuals/shared.ts finds it */
const HEAD = f.att[1][LAST][2] > f.att[0][LAST][2] ? 1 : 0;
const sum = (a: ArrayLike<number>): number => Array.from(a).reduce((x, y) => x + y, 0);
const r2 = (x: number): string => x.toFixed(2);
const r3 = (x: number): string => x.toFixed(3);

describe('vectors: dot products and angles', () => {
  it('a lookup is a one-hot list times the table E, plus the position stamp', () => {
    const E = (i: number): number[] => M.emb(i);
    for (let t = 0; t < f.T; t++) {
      const onehot = Array.from({ length: LM.V }, (_, i) => (i === CAT[t] ? 1 : 0));
      for (let j = 0; j < LM.D; j++) {
        const row = sum(onehot.map((o, i) => o * E(i)[j]));
        expect(f.x0[t][j]).toBeCloseTo(row + M.w[M.off.P + t * LM.D + j], 12);
      }
    }
  });

  it('cos = a·b / (|a| × |b|), with the numbers the lesson quotes', () => {
    const [cat, kitten, mat] = ['cat', 'kitten', 'mat'].map((w) => M.emb(id[w]));
    expect(r3(LM.dot(cat, kitten))).toBe('1.259');
    expect(r3(MX.len(cat))).toBe('1.132');
    expect(r3(MX.len(kitten))).toBe('1.115');
    expect(LM.dot(cat, kitten) / (MX.len(cat) * MX.len(kitten))).toBeCloseTo(LM.cos(cat, kitten), 12);
    expect(r3(LM.cos(cat, kitten))).toBe('0.998');
    expect(Math.round(MX.angle(cat, kitten))).toBe(3);
    expect(r3(LM.dot(cat, mat))).toBe('-0.386');
    expect(Math.round(MX.angle(cat, mat))).toBe(109);
  });
});

describe('attention: the look-back as four lines', () => {
  const D = LM.D;
  const times = (x: ArrayLike<number>, part: 'Wq' | 'Wk' | 'Wv' | 'Wo'): number[] =>
    Array.from({ length: D }, (_, j) => sum(Array.from(x, (xi, i) => xi * M.w[M.off[part] + i * D + j])));

  it('q, k and v are the vector times one 16 × 16 table each: 1,024 numbers with the output table', () => {
    for (let t = 0; t < f.T; t++) {
      times(f.x0[t], 'Wq').forEach((v, j) => expect(f.q[t][j]).toBeCloseTo(v, 12));
      times(f.x0[t], 'Wk').forEach((v, j) => expect(f.k[t][j]).toBeCloseTo(v, 12));
      times(f.x0[t], 'Wv').forEach((v, j) => expect(f.v[t][j]).toBeCloseTo(v, 12));
    }
    expect(M.sz.Wq + M.sz.Wk + M.sz.Wv + M.sz.Wo).toBe(1024);
  });

  it('score = q·k / √8 over half of each list, shares = softmax over s ≤ t, and later places get nothing', () => {
    for (let hd = 0; hd < LM.NH; hd++) {
      const half = (x: ArrayLike<number>): number[] => Array.from(x).slice(hd * LM.DH, (hd + 1) * LM.DH);
      for (let t = 0; t < f.T; t++) {
        const scores = Array.from({ length: t + 1 }, (_, s) => LM.dot(half(f.q[t]), half(f.k[s])) / Math.sqrt(8));
        scores.forEach((s, k) => expect(f.sc[hd][t][k]).toBeCloseTo(s, 12));
        LM.softmax(scores).forEach((a, k) => expect(f.att[hd][t][k]).toBeCloseTo(a, 12));
        for (let s = t + 1; s < f.T; s++) expect(f.att[hd][t][s]).toBe(0);
        MX.shares(f, hd, t, Math.sqrt(LM.DH)).forEach((a, k) => expect(f.att[hd][t][k]).toBeCloseTo(a, 12));
      }
    }
  });

  it('the new vector is the old one plus the blend times the output table', () => {
    for (let t = 0; t < f.T; t++) {
      const blend = Array.from({ length: D }, (_, j) => {
        const hd = Math.floor(j / LM.DH);
        return sum(Array.from({ length: t + 1 }, (_, s) => f.att[hd][t][s] * f.v[s][j]));
      });
      times(blend, 'Wo').forEach((v, j) => expect(f.x1[t][j]).toBeCloseTo(f.x0[t][j] + v, 12));
    }
  });

  it('quotes the right numbers for the last "the" and the cat', () => {
    const S = f.sc[HEAD][LAST];
    expect(r2(S[2] * Math.sqrt(8))).toBe('10.27');
    expect(r2(Math.sqrt(8))).toBe('2.83');
    expect(r2(S[2])).toBe('3.63');
    expect(Math.max(...Array.from(S).filter((_, s) => s !== 2))).toBeLessThan(-1.6);
    expect(Math.round(f.att[HEAD][LAST][2] * 100)).toBe(98);
    expect(Math.round(f.att[1 - HEAD][LAST][2] * 100)).toBe(34);
    expect(Math.round(MX.shares(f, 1 - HEAD, LAST, 1)[2] * 100)).toBe(62);
  });
});

describe('the whole trip: scores, softmax and gaps', () => {
  it('a score is the finished vector times a column of U, plus an offset', () => {
    for (let c = 0; c < LM.V; c++) {
      const col = Array.from({ length: LM.D }, (_, j) => M.w[M.off.U + j * LM.V + c]);
      expect(z[c]).toBeCloseTo(LM.dot(f.x2[LAST], col) + M.w[M.off.bU + c], 12);
    }
  });

  it('quotes the top scores in order', () => {
    const top = LM.top(p, 6);
    expect(top.map((t) => t.w)).toEqual(['mat', 'sofa', 'chair', 'floor', 'box', 'bed']);
    expect(top.map((t) => r2(z[t.i]))).toEqual(['5.95', '5.11', '4.38', '4.33', '4.28', '0.01']);
  });

  it('softmax is exp over the total, and only gaps count', () => {
    const e = Array.from(z, Math.exp);
    e.forEach((v, c) => expect(p[c]).toBeCloseTo(v / sum(e), 12));
    expect(p[id.mat] / p[id.sofa]).toBeCloseTo(Math.exp(z[id.mat] - z[id.sofa]), 10);
    expect(r2(z[id.mat] - z[id.sofa])).toBe('0.84');
    expect(r2(p[id.mat] / p[id.sofa])).toBe('2.31');
    expect((p[id.mat] * 100).toFixed(1)).toBe('49.2');
    expect((p[id.sofa] * 100).toFixed(1)).toBe('21.3');
    LM.softmax(Array.from(z, (v) => v + 5)).forEach((v, c) => expect(v).toBeCloseTo(p[c], 12));
  });

  it('adding 1 to a score multiplies the odds by e: mat goes from 49% to 72%', () => {
    const q = MX.shift(z, id.mat, 1);
    const odds = (x: number): number => x / (1 - x);
    expect(odds(q[id.mat]) / odds(p[id.mat])).toBeCloseTo(Math.E, 10);
    expect(Math.round(p[id.mat] * 100)).toBe(49);
    expect(Math.round(q[id.mat] * 100)).toBe(72);
  });
});

describe('choosing: temperature is a power', () => {
  it('softmax(z / T) is p to the power 1/T, rescaled', () => {
    for (const T of [0.5, 1.3, 2]) {
      const pow = Array.from(p, (v) => Math.pow(v, 1 / T));
      LM.softmax(z, T).forEach((v, c) => expect(v).toBeCloseTo(pow[c] / sum(pow), 10));
    }
  });

  it('quotes the squares at T = 0.5 and the root at T = 2', () => {
    const sq = p.map((v) => v * v);
    expect(r3(p[id.mat])).toBe('0.492');
    expect(r3(p[id.sofa])).toBe('0.213');
    expect(r3(sq[id.mat])).toBe('0.242');
    expect(r3(sq[id.sofa])).toBe('0.045');
    expect(r3(sum(sq))).toBe('0.316');
    expect(Math.round(LM.softmax(z, 0.5)[id.mat] * 100)).toBe(77);
    expect(Math.round(LM.softmax(z, 2)[id.mat] * 100)).toBe(30);
  });

  it('counts the words the model is torn between: e to the entropy', () => {
    expect(MX.choices([0.25, 0.25, 0.25, 0.25])).toBeCloseTo(4, 12);
    expect(MX.choices(p).toFixed(1)).toBe('4.0');
    expect(MX.choices(LM.softmax(z, 0.5)).toFixed(1)).toBe('2.2');
    expect(MX.choices(LM.softmax(z, 2)).toFixed(1)).toBe('7.8');
  });

  it('top-p keeps four words at 90% and gives mat 54%', () => {
    const { kept, sum: S } = MX.topP(p, 0.9);
    expect(kept.map((i) => LM.vocab[i])).toEqual(['mat', 'sofa', 'chair', 'floor']);
    expect((S * 100).toFixed(1)).toBe('90.4');
    expect(Math.round((p[id.mat] / S) * 100)).toBe(54);
    expect(Math.round(p[id.box] * 100)).toBe(9);
    expect(MX.topP(p, 1).kept).toHaveLength(LM.V);
  });
});

describe('learning: slopes, the chain rule, Adam', () => {
  const g = new Float64Array(M.n);
  M.backward(
    f,
    CAT.map(() => id.mat),
    g,
    null,
    1,
    CAT.map((_, t) => (t === LAST ? 1 : 0)),
  );

  it('the slope of the loss along a score is p − y', () => {
    const s = MX.scoreSlopes(p, id.mat);
    for (let c = 0; c < LM.V; c++) expect(g[M.off.bU + c]).toBeCloseTo(s[c], 12);
    expect(r3(s[id.mat])).toBe('-0.508');
    expect(r3(s[id.sofa])).toBe('0.213');
    expect(sum(s)).toBeCloseTo(0, 12);
  });

  it('one step back: the slope of a number in U is what came in times the slope from above', () => {
    for (let j = 0; j < LM.D; j++)
      for (let c = 0; c < LM.V; c++) expect(g[M.off.U + j * LM.V + c]).toBeCloseTo(f.x2[LAST][j] * (p[c] - (c === id.mat ? 1 : 0)), 12);
    expect(r3(f.x2[LAST][0])).toBe('0.360');
    expect(r3(g[M.off.U + id.mat])).toBe('-0.183');
  });

  it('backprop slopes match what wiggling a number measures (the slope-check figure)', () => {
    for (const index of [M.off.bU + id.mat, M.off.bU + id.sofa, M.off.E + id.cat * LM.D + 13, M.off.Wq + 36]) {
      const [down, up] = MX.lossAlong(M, CAT, id.mat, index, [-1e-5, 1e-5]);
      expect(MX.slope(M, CAT, id.mat, index)).toBeCloseTo((up - down) / 2e-5, 6);
      expect(MX.slope(M, CAT, id.mat, index)).toBeCloseTo(g[index], 12);
    }
    expect(MX.lossAlong(M, CAT, id.mat, 0, [0])[0]).toBeCloseTo(MX.lastLoss(M, CAT, id.mat), 12);
    expect(Array.from(M.w)).toEqual(Array.from(LM.Model.from(W).w));
  });

  it('Adam is the three lines in the lesson', () => {
    const r = LM.rng(8);
    const w = Float64Array.from({ length: 6 }, () => r() - 0.5);
    const mine = Array.from(w);
    const m = mine.map(() => 0);
    const v = mine.map(() => 0);
    const adam = new LM.Adam(w.length, 0.02);
    for (let n = 1; n <= 5; n++) {
      const grad = Float64Array.from({ length: 6 }, () => (r() - 0.5) * 3);
      adam.step(w, grad);
      for (let i = 0; i < 6; i++) {
        m[i] = 0.9 * m[i] + 0.1 * grad[i];
        v[i] = 0.999 * v[i] + 0.001 * grad[i] ** 2;
        const Mh = m[i] / (1 - 0.9 ** n);
        const Vh = v[i] / (1 - 0.999 ** n);
        mine[i] -= (0.02 * Mh) / (Math.sqrt(Vh) + 0.00000001);
        expect(w[i]).toBeCloseTo(mine[i], 12);
      }
    }
  });

  it('on the first nudge every number the batch touches moves by the learning rate', () => {
    const fresh = new LM.Model(23);
    const before = Float64Array.from(fresh.w);
    new LM.Trainer(fresh, LM.library(), { batch: 24, lr: 0.02, seed: 23 }).step();
    const moved = Array.from(fresh.w, (v, i) => Math.abs(v - before[i])).filter((d) => d > 0);
    expect(moved).toHaveLength(3467);
    for (const d of moved) {
      expect(d).toBeGreaterThan(0.0195);
      expect(d).toBeLessThan(0.02001);
    }
  });

  it('weight decay multiplies every number by 1 − rate × 0.1 after the step', () => {
    const a = new LM.Model(23);
    const b = new LM.Model(23);
    new LM.Trainer(a, LM.library(), { batch: 24, lr: 0.02, seed: 23 }).step();
    new LM.Trainer(b, LM.library(), { batch: 24, lr: 0.02, wd: 0.1, seed: 23 }).step();
    for (let i = 0; i < a.n; i++) expect(b.w[i]).toBeCloseTo(a.w[i] * (1 - 0.02 * 0.1), 12);
  });
});

describe('pretraining: why the loss stops', () => {
  const P = MX.placeOdds('cat');

  it('loss = entropy + KL, and nothing beats the true odds', () => {
    expect(MX.crossEntropy(P, p)).toBeCloseTo(MX.entropy(P) + MX.kl(P, p), 12);
    expect(MX.kl(P, P)).toBe(0);
    for (const q of [0.05, 0.3, 0.49, 0.51, 0.8, 0.95])
      expect(MX.crossEntropy(P, MX.withChance(P, id.mat, q))).toBeGreaterThan(MX.entropy(P));
    expect(sum(MX.withChance(P, id.mat, 0.8))).toBeCloseTo(1, 12);
    expect(MX.withChance(P, id.mat, 0.5)[id.sofa]).toBeCloseTo(0.2, 12);
  });

  it('quotes the cat spot: entropy 1.359, our model 1.363, a gap of 0.004', () => {
    expect([P[id.mat], P[id.sofa], P[id.box], P[id.chair], P[id.floor]].map((v) => Math.round(v * 10))).toEqual([5, 2, 1, 1, 1]);
    expect(MX.entropy(P)).toBeCloseTo(0.5 * Math.log(2) + 0.2 * Math.log(5) + 0.3 * Math.log(10), 12);
    expect(r3(MX.entropy(P))).toBe('1.359');
    expect(r3(MX.crossEntropy(P, p))).toBe('1.363');
    expect(r3(MX.kl(P, p))).toBe('0.004');
  });

  it('the whole library: a floor of 0.694, and the shipped model at 0.696', () => {
    const lib = LM.library();
    expect(r3(MX.floorOf(lib))).toBe('0.694');
    expect(r3(M.loss(lib))).toBe('0.696');
    expect(M.loss(lib)).toBeGreaterThan(MX.floorOf(lib));
    // after "on" the next word is always "the": that spot costs nothing
    expect(M.next(['the', 'cat', 'sat', 'on'])[id.the]).toBeGreaterThan(0.999);
  });
});

describe('scale: the best split of a budget', () => {
  it('is the curve the lesson shows', () => {
    expect(MX.lawLoss(1e8, 10 ** 9.5)).toBeCloseTo(1.82 + 482.01 / 1e8 ** 0.35 + 2085.43 / 10 ** (9.5 * 0.37), 12);
  });

  it('at the best split, alpha × model penalty = beta × text penalty, and no neighbour does better', () => {
    for (const C of [1e18, 1e21, 6 * 175e9 * 300e9, 1e25]) {
      const N = MX.lawBest(C);
      const D = MX.lawText(C, N);
      const { model, text } = MX.lawParts(N, D);
      expect(MX.LAW.alpha * model).toBeCloseTo(MX.LAW.beta * text, 10);
      expect(text / model).toBeCloseTo(0.35 / 0.37, 10);
      for (const k of [0.9, 1.1]) expect(MX.lawLoss(N * k, MX.lawText(C, N * k))).toBeGreaterThan(MX.lawLoss(N, D));
    }
    expect(r2(0.35 / 0.37)).toBe('0.95');
  });

  it('quotes the worked budget: 57 billion parameters, 915 billion tokens, 16 to 1, loss 1.98', () => {
    const C = 6 * 175e9 * 300e9;
    const N = MX.lawBest(C);
    const D = MX.lawText(C, N);
    expect(Math.round(N / 1e9)).toBe(57);
    expect(Math.round(D / 1e9)).toBe(915);
    expect(Math.round(D / N)).toBe(16);
    expect(r2(MX.lawLoss(N, D))).toBe('1.98');
    const ratio = (c: number): number => MX.lawText(c, MX.lawBest(c)) / MX.lawBest(c);
    expect(Math.round(ratio(1e18))).toBe(23);
    expect(Math.round(ratio(1e25))).toBe(14);
  });
});

describe('fine-tuning: what a rank can and cannot do', () => {
  const ship = LM.shipLibrary();
  const after = (rank: number): number => {
    const { model, trainer } = MX.loraRun(M, rank, ship);
    for (let i = 0; i < 300; i++) trainer.step();
    return model.loss(ship);
  };

  it('the scores with a plug-in are x·U + (x·A)·B + b, and it holds 59 × r numbers', () => {
    const { model, trainer } = MX.loraRun(M, 2, ship);
    for (let i = 0; i < 20; i++) trainer.step();
    const g = model.forward(CAT);
    const { A, B } = model.lora!;
    for (let c = 0; c < LM.V; c++) {
      let add = 0;
      for (let k = 0; k < 2; k++) add += sum(Array.from(g.x2[LAST], (x, j) => x * A[j * 2 + k])) * B[k * LM.V + c];
      expect(g.logits[LAST][c]).toBeCloseTo(z[c] + add, 10);
    }
    for (const r of [1, 2, 8]) expect(M.clone().addLoRA(r).loraSize()).toBe(MX.loraSize(r));
    expect(MX.loraSize(1)).toBe(59);
    expect(M.sz.U).toBe(688);
  });

  it('B starts at 0, so nothing changes at first and the first nudge moves only B', () => {
    const m = M.clone().addLoRA(2, 5);
    const ids = LM.seq(ship[0]);
    const g = m.forward(ids.slice(0, -1));
    g.logits.forEach((row, t) => row.forEach((v, c) => expect(v).toBe(M.forward(ids.slice(0, -1)).logits[t][c])));
    const gl = { A: new Float64Array(m.lora!.A.length), B: new Float64Array(m.lora!.B.length) };
    m.backward(g, ids.slice(1), null, gl, 1);
    expect(Math.max(...Array.from(gl.A, Math.abs))).toBe(0);
    expect(Math.max(...Array.from(gl.B, Math.abs))).toBeGreaterThan(0.1);
    // with A at 0 as well, neither slope is anything but 0
    m.lora!.A.fill(0);
    const gl0 = { A: new Float64Array(gl.A.length), B: new Float64Array(gl.B.length) };
    m.backward(m.forward(ids.slice(0, -1)), ids.slice(1), null, gl0, 1);
    expect(Math.max(...Array.from(gl0.A, Math.abs), ...Array.from(gl0.B, Math.abs))).toBe(0);
  });

  // trains four plug-ins: about 6 s on a GitHub runner, over vitest's 5 s default
  it('quotes the loss on the ship sentences for each rank', { timeout: 60_000 }, () => {
    expect(r2(M.loss(ship))).toBe('2.84');
    expect([1, 2, 3, 8].map((r) => r2(after(r)))).toEqual(['0.57', '0.43', '0.40', '0.39']);
    const full = M.clone();
    const tr = new LM.Trainer(full, ship, { mode: 'full', lr: 0.01, seed: 4 });
    for (let i = 0; i < 300; i++) tr.step();
    expect(r2(full.loss(ship))).toBe('0.37');
    expect(r2(MX.floorOf(ship))).toBe('0.37');
    expect(full.loss(ship)).toBeGreaterThan(MX.floorOf(ship));
  });
});

describe('preferences: where the leash comes from', () => {
  // the four kinds of answer in the "leash" figure: Clear, Rambling, Curt, Flattering
  const old = [0.35, 0.25, 0.3, 0.1];
  const score = [1, -0.5, -0.2, 1.6];
  const goal = (q: number[], beta: number): number => MX.average(q, score) - beta * MX.kl(q, old);

  it('a vote is softmax over two scores', () => {
    for (const [a, b] of [
      [0.3, 1.1],
      [2, -1],
    ])
      expect(MX.beats(a, b)).toBeCloseTo(LM.softmax([a, b])[0], 12);
    expect([0, 1, -1].map((gap) => r2(-Math.log(MX.beats(gap, 0))))).toEqual(['0.69', '0.31', '1.31']);
  });

  it('old × exp(score / β) is the best the goal allows', () => {
    const rnd = LM.rng(3);
    for (const beta of [0.25, 1, 2]) {
      const best = MX.tilt(old, score, 1 / beta);
      for (let k = 0; k < 500; k++) {
        const q = best.map((v) => v * Math.exp((rnd() - 0.5) * 0.8));
        const s = sum(q);
        expect(
          goal(
            q.map((v) => v / s),
            beta,
          ),
        ).toBeLessThanOrEqual(goal(best, beta) + 1e-12);
      }
      // r − β ln(new / old) is the same for every answer
      const level = best.map((v, c) => score[c] - beta * Math.log(v / old[c]));
      level.forEach((v) => expect(v).toBeCloseTo(level[0], 10));
    }
  });

  it('quotes the figure at β = 1 and β = 0.25', () => {
    const one = MX.tilt(old, score, 1);
    expect([one[0], one[3]].map((v) => Math.round(v * 100))).toEqual([52, 27]);
    expect(MX.average(old, score)).toBeCloseTo(0.325, 12);
    expect(r3(MX.average(one, score))).toBe('0.878');
    expect(r2(MX.kl(one, old))).toBe('0.27');
    const quarter = MX.tilt(old, score, 4);
    expect(r2(MX.average(quarter, score))).toBe('1.45');
    expect(r2(MX.kl(quarter, old))).toBe('1.43');
    expect(Math.round(quarter[3] * 100)).toBe(76);
  });
});

describe('reasoning: the policy gradient', () => {
  const rewards = Array.from({ length: LM.V }, (_, c) => (c === id.sofa ? 1 : 0));
  const J = MX.average(p, rewards);

  it('the slope of ln p of the tried move along the scores is y − p', () => {
    for (const a of [id.sofa, id.mat]) {
      const base = Math.log(p[a]);
      for (const c of [id.mat, id.sofa, id.box]) {
        const up = Math.log(MX.shift(z, c, 1e-6)[a]);
        expect((up - base) / 1e-6).toBeCloseTo((c === a ? 1 : 0) - p[c], 5);
      }
    }
  });

  it('averaged over attempts the nudge is p × (R − J), with or without a baseline', () => {
    for (const b of [0, J, 0.5]) {
      const mean = new Array<number>(LM.V).fill(0);
      for (let a = 0; a < LM.V; a++) MX.pgNudge(p, a, rewards[a], b).forEach((v, c) => (mean[c] += p[a] * v));
      MX.pgAverage(p, rewards).forEach((v, c) => expect(mean[c]).toBeCloseTo(v, 12));
    }
    // and it is the true slope of the average reward
    for (const c of [id.mat, id.sofa, id.chair]) {
      const up = MX.average(MX.shift(z, c, 1e-6), rewards);
      expect((up - J) / 1e-6).toBeCloseTo(MX.pgAverage(p, rewards)[c], 5);
    }
  });

  it('the baseline makes the nudges less noisy', () => {
    const noise = (b: number): number => {
      let v = 0;
      for (let c = 0; c < LM.V; c++)
        for (let a = 0; a < LM.V; a++) v += p[a] * (MX.pgNudge(p, a, rewards[a], b)[c] - MX.pgAverage(p, rewards)[c]) ** 2;
      return v;
    };
    expect(noise(J)).toBeLessThan(noise(0));
  });

  it('quotes one rewarded and one failed attempt', () => {
    expect(r2(J)).toBe('0.21');
    const hit = MX.pgNudge(p, id.sofa, 1, J);
    expect([hit[id.sofa], hit[id.mat]].map(r2)).toEqual(['0.62', '-0.39']);
    const miss = MX.pgNudge(p, id.mat, 0, J);
    expect([miss[id.mat], miss[id.sofa]].map(r2)).toEqual(['-0.11', '0.05']);
    expect(Math.max(...MX.pgNudge(p, id.mat, 0, 0).map(Math.abs))).toBe(0);
  });
});

describe('images: patches as arithmetic', () => {
  it('counts tokens, numbers and looks', () => {
    expect(MX.patchCount(16, 4, 1)).toEqual({ tokens: 16, numbers: 16, looks: 136 });
    expect(MX.patchCount(224, 16, 3)).toEqual({ tokens: 196, numbers: 768, looks: 19306 });
    expect(MX.patchCount(16, 2, 1).tokens).toBe(4 * MX.patchCount(16, 4, 1).tokens);
    // our own model: 8 tokens, each looking back at itself and all earlier ones
    expect(sum(Array.from({ length: LM.T }, (_, t) => t + 1))).toBe((LM.T * (LM.T + 1)) / 2);
  });

  it('the matching loss is ln n when nothing is matched and near 0 when everything is', () => {
    const flat = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
    expect(MX.matchLoss(flat)).toBeCloseTo(Math.log(4), 12);
    const sharp = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => (i === j ? 20 : 0)));
    expect(MX.matchLoss(sharp)).toBeLessThan(1e-6);
  });
});
