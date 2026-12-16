/**
 * The formulas of the "The maths, in full" sections, written once, with no DOM.
 * The figures of those sections draw what these functions return, and tests/unit/maths.test.ts holds every
 * one of them against the engine. If a formula in a lesson changes, it changes here and in that test too.
 */
import * as LM from '../model/engine';

type Nums = ArrayLike<number>;

const sum = (a: Nums): number => Array.from(a).reduce((x, y) => x + y, 0);

/* ---------- lists of chances ---------- */

/** Average surprise of a list of chances: H = − Σ p ln p. */
export function entropy(p: Nums): number {
  let h = 0;
  for (let i = 0; i < p.length; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]);
  return h;
}

/** e^H: the number of equally likely words that would be just as hard to guess. */
export const choices = (p: Nums): number => Math.exp(entropy(p));

/** The loss paid on average when the text follows `truth` and the model offers `offer`: − Σ P ln Q. */
export function crossEntropy(truth: Nums, offer: Nums): number {
  let l = 0;
  for (let i = 0; i < truth.length; i++) if (truth[i] > 0) l -= truth[i] * Math.log(Math.max(offer[i], 1e-12));
  return l;
}

/** KL divergence from `q` to `p`: Σ p ln( p / q ). Never negative, and 0 only when the lists are equal. */
export function kl(p: Nums, q: Nums): number {
  let d = 0;
  for (let i = 0; i < p.length; i++) if (p[i] > 0) d += p[i] * Math.log(p[i] / Math.max(q[i], 1e-12));
  return d;
}

/** Top-p: the shortest run of the likeliest words whose chances add up to at least `keep`, and that sum. */
export function topP(p: Nums, keep: number): { kept: number[]; sum: number } {
  const order = Array.from(p, (_, i) => i).sort((a, b) => p[b] - p[a]);
  const kept: number[] = [];
  let s = 0;
  for (const i of order) {
    if (s >= keep - 1e-9) break;
    kept.push(i);
    s += p[i];
  }
  return { kept, sum: s };
}

/* ---------- vectors ---------- */

/** Length of a list: √( a · a ). */
export const len = (a: Nums): number => Math.sqrt(LM.dot(a, a));

/** The angle between two lists, in degrees. */
export const angle = (a: Nums, b: Nums): number => (Math.acos(Math.max(-1, Math.min(1, LM.cos(a, b)))) * 180) / Math.PI;

/* ---------- attention ---------- */

/**
 * The shares reader `t` would hand out in one head if the dot products were divided by `div`.
 * The model itself divides by √8 (`Math.sqrt(LM.DH)`); with that value this returns `f.att[head][t]`.
 */
export function shares(f: LM.Forward, head: number, t: number, div: number): number[] {
  const raw = Array.from(f.sc[head][t].subarray(0, t + 1), (s) => s * Math.sqrt(LM.DH));
  return LM.softmax(
    raw.map((x) => x / div),
    1,
  );
}

/* ---------- scores and chances ---------- */

/** The chances after `add` is added to the score of word `c`. */
export function shift(z: Nums, c: number, add: number): number[] {
  const z2 = Array.from(z);
  z2[c] += add;
  return LM.softmax(z2, 1);
}

/* ---------- slopes ---------- */

/** The slope of the loss −ln p[y] along every score: p − y. */
export const scoreSlopes = (p: Nums, y: number): number[] => Array.from(p, (v, c) => v - (c === y ? 1 : 0));

/** The loss of the last guess of `ids`, with `y` as the right word. */
export const lastLoss = (m: LM.Model, ids: number[], y: number): number => {
  const f = m.forward(ids);
  return -Math.log(Math.max(f.probs[f.T - 1][y], 1e-12));
};

/** Backpropagation's slope of that loss along the number at `index` in `m.w`. */
export function slope(m: LM.Model, ids: number[], y: number, index: number): number {
  const f = m.forward(ids);
  const g = new Float64Array(m.n);
  const targets = ids.map(() => y);
  m.backward(
    f,
    targets,
    g,
    null,
    1,
    ids.map((_, t) => (t === f.T - 1 ? 1 : 0)),
  );
  return g[index];
}

/** That loss as the number at `index` is moved by each of `deltas`. Works on a copy; `m` is not changed. */
export function lossAlong(m: LM.Model, ids: number[], y: number, index: number, deltas: readonly number[]): number[] {
  const c = m.clone();
  const keep = c.w[index];
  return deltas.map((d) => {
    c.w[index] = keep + d;
    return lastLoss(c, ids, y);
  });
}

/* ---------- the library's own indecision ---------- */

/**
 * The lowest average loss any model can reach on these sentences: at every spot, the entropy of what
 * the sentences themselves do next, given the sentence so far.
 */
export function floorOf(sents: readonly string[]): number {
  const next = new Map<string, Map<number, number>>();
  let n = 0;
  for (const s of sents) {
    const ids = LM.seq(s);
    for (let t = 0; t < ids.length - 1; t++) {
      const key = ids.slice(0, t + 1).join(' ');
      const m = next.get(key) ?? new Map<number, number>();
      m.set(ids[t + 1], (m.get(ids[t + 1]) ?? 0) + 1);
      next.set(key, m);
      n++;
    }
  }
  let total = 0;
  for (const m of next.values()) {
    const all = sum([...m.values()]);
    for (const c of m.values()) total -= c * Math.log(c / all);
  }
  return total / n;
}

/** Where an animal sits in the library, as true odds over the whole dictionary. */
export function placeOdds(animal: string): number[] {
  const counts = LM.places[animal];
  const all = sum(Object.values(counts));
  const p = new Array<number>(LM.V).fill(0);
  for (const [w, c] of Object.entries(counts)) p[LM.id[w]] = c / all;
  return p;
}

/** The odds `truth` with word `c` moved to chance `q` and every other word kept in proportion. */
export function withChance(truth: Nums, c: number, q: number): number[] {
  const rest = 1 - truth[c];
  return Array.from(truth, (v, i) => (i === c ? q : (v * (1 - q)) / rest));
}

/* ---------- scale ---------- */

/** The fitted curve the lesson "scale" quotes: L(N, D) = floor + A / N^alpha + B / D^beta. */
export const LAW = { floor: 1.82, A: 482.01, alpha: 0.35, B: 2085.43, beta: 0.37 } as const;

export const lawParts = (N: number, D: number): { model: number; text: number } => ({
  model: LAW.A / Math.pow(N, LAW.alpha),
  text: LAW.B / Math.pow(D, LAW.beta),
});

export const lawLoss = (N: number, D: number): number => LAW.floor + lawParts(N, D).model + lawParts(N, D).text;

/** Tokens of text a budget of `C` operations leaves for a model of `N` parameters: C ≈ 6 × N × D. */
export const lawText = (C: number, N: number): number => C / (6 * N);

/** The model size with the lowest loss on a budget of `C` operations: where alpha × model penalty = beta × text penalty. */
export function lawBest(C: number): number {
  const { A, alpha, B, beta } = LAW;
  return Math.pow((alpha * A) / (beta * B), 1 / (alpha + beta)) * Math.pow(C / 6, beta / (alpha + beta));
}

/* ---------- LoRA ---------- */

/** A copy of `base` with a fresh plug-in of the given rank, and the trainer the lesson "finetune" uses for it. */
export function loraRun(base: LM.Model, rank: number, sents: readonly string[]): { model: LM.Model; trainer: LM.Trainer } {
  const model = base.clone().addLoRA(rank, 5);
  return { model, trainer: new LM.Trainer(model, sents, { mode: 'lora', lr: 0.03, seed: 4 }) };
}

/** Numbers in a plug-in of this rank: A is 16 × r and B is r × 43. */
export const loraSize = (rank: number): number => rank * (LM.D + LM.V);

/* ---------- preferences ---------- */

/** The chance that A beats B when the scorer gives them `rA` and `rB`. */
export const beats = (rA: number, rB: number): number => 1 / (1 + Math.exp(rB - rA));

/** The leash: new ∝ old × exp( push × score ), where push = 1 / β. */
export function tilt(old: Nums, score: Nums, push: number): number[] {
  const z = Array.from(old, (v, i) => v * Math.exp(push * score[i]));
  const s = sum(z);
  return z.map((v) => v / s);
}

/** Average score of what the model writes. */
export const average = (p: Nums, score: Nums): number => sum(Array.from(p, (v, i) => v * score[i]));

/* ---------- reinforcement ---------- */

/** The nudge to every score after one attempt (before the rate): ( R − b ) × ( y − p ). */
export const pgNudge = (p: Nums, tried: number, reward: number, baseline: number): number[] =>
  Array.from(p, (v, c) => (reward - baseline) * ((c === tried ? 1 : 0) - v));

/** The nudge averaged over every attempt the model could make: p × ( R − J ). The baseline drops out. */
export function pgAverage(p: Nums, rewards: Nums): number[] {
  const J = average(p, rewards);
  return Array.from(p, (v, c) => v * (rewards[c] - J));
}

/* ---------- pictures ---------- */

/** Cutting a square picture: tokens, numbers in each, and looks when every token looks back at itself and all earlier ones. */
export function patchCount(side: number, patch: number, channels: number): { tokens: number; numbers: number; looks: number } {
  const tokens = (side / patch) ** 2;
  return { tokens, numbers: patch * patch * channels, looks: (tokens * (tokens + 1)) / 2 };
}

/** The matching loss over a square table of likeness scores S[picture][caption]. */
export function matchLoss(S: readonly Nums[]): number {
  let l = 0;
  for (let i = 0; i < S.length; i++) {
    l -= Math.log(LM.softmax(S[i], 1)[i]);
    l -= Math.log(
      LM.softmax(
        S.map((r) => r[i]),
        1,
      )[i],
    );
  }
  return l / (2 * S.length);
}
