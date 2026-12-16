/**
 * A real, tiny transformer language model that runs and trains in the browser.
 *
 * One block: token + position embeddings -> 2-head causal self-attention -> MLP -> a score for every word.
 * Everything the course shows (attention shares, vectors, chances) is read from this model.
 * The module has no DOM dependencies, so the same code runs in Node for tests and retraining.
 */

/* ---------- vocabulary and the two little libraries ---------- */

export const vocab: readonly string[] = (
  '. the cat kitten dog puppy bird boy girl sat slept lay ate was is on ' +
  'mat rug sofa bed floor chair box roof grass table fish bone seeds happy tired sleepy soft red big ' +
  'parrot captain sailor stood deck mast hammock ship'
).split(' ');

/** Size of the dictionary. */
export const V = vocab.length;

/** Word -> token number. */
export const id: Readonly<Record<string, number>> = Object.fromEntries(vocab.map((w, i) => [w, i]));

export type Kind = 'who' | 'where' | 'does' | 'food' | 'how' | 'glue';

const KINDS: Record<Exclude<Kind, 'glue'>, string[]> = {
  who: 'cat kitten dog puppy bird boy girl parrot captain sailor'.split(' '),
  where: 'mat rug sofa bed floor chair box roof grass table deck mast hammock ship'.split(' '),
  does: 'sat slept lay ate was is stood'.split(' '),
  food: 'fish bone seeds'.split(' '),
  how: 'happy tired sleepy soft red big'.split(' '),
};

/** The role a word plays in the stories. Used only to colour tokens in visuals. */
export function kind(w: string): Kind {
  const lw = String(w).toLowerCase();
  for (const k of Object.keys(KINDS) as (keyof typeof KINDS)[]) if (KINDS[k].includes(lw)) return k;
  return 'glue';
}

/** Vector size. */
export const D = 16;
/** Attention heads. */
export const NH = 2;
/** Numbers per head. */
export const DH = 8;
/** Switches in the thinking layer. */
export const HID = 32;
/** Longest text the model reads, in tokens. */
export const T = 8;

export type Rng = () => number;

/** A small seeded random generator (xorshift), so training runs can be repeated exactly. */
export function rng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export function randn(r: Rng): number {
  let u = 0;
  let v = 0;
  while (!u) u = r();
  while (!v) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function shuffle<A>(a: A[], r: Rng): A[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

type PlaceCounts = Record<string, number>;

const CAT: PlaceCounts = { mat: 5, sofa: 2, box: 1, chair: 1, floor: 1 };
const DOG: PlaceCounts = { rug: 5, floor: 2, grass: 2, mat: 1 };
const BIRD: PlaceCounts = { roof: 5, table: 2, chair: 2, grass: 1 };
const BOY: PlaceCounts = { chair: 4, bed: 3, sofa: 2, floor: 1 };

/** Where each animal sits, out of 10 stories. The model has to discover this table by reading. */
export const places: Readonly<Record<string, PlaceCounts>> = {
  cat: CAT,
  dog: DOG,
  bird: BIRD,
  boy: BOY,
  kitten: CAT,
  puppy: DOG,
  girl: BOY,
};

const FOOD: Record<string, string> = { cat: 'fish', kitten: 'fish', dog: 'bone', puppy: 'bone', bird: 'seeds', boy: 'fish', girl: 'fish' };
const COPIES: Record<string, number> = { cat: 2, dog: 2, kitten: 1, puppy: 1, bird: 1, boy: 1, girl: 1 };

/** The pretraining library: 344 short sentences. */
export function library(seed = 7): string[] {
  const out: string[] = [];
  for (const S of Object.keys(COPIES)) {
    for (let c = 0; c < COPIES[S]; c++) {
      for (const v of ['sat', 'slept', 'lay']) {
        for (const P of Object.keys(places[S])) {
          for (let n = 0; n < places[S][P]; n++) out.push(`the ${S} ${v} on the ${P} .`);
        }
      }
      for (let n = 0; n < 3; n++) out.push(`the ${S} ate the ${FOOD[S]} .`);
      for (const a of ['tired', 'sleepy', 'happy']) out.push(`the ${S} was ${a} .`);
    }
  }
  const things: [string, string, number][] = [
    ['mat', 'soft', 3],
    ['mat', 'red', 2],
    ['rug', 'red', 3],
    ['rug', 'soft', 2],
    ['sofa', 'big', 2],
    ['sofa', 'soft', 2],
    ['bed', 'soft', 2],
    ['box', 'big', 2],
    ['roof', 'red', 2],
  ];
  for (const [x, a, n] of things) for (let c = 0; c < n; c++) out.push(`the ${x} is ${a} .`);
  return shuffle(out, rng(seed));
}

/** The small, focused set for fine-tuning: life on a ship. */
export function shipLibrary(seed = 11): string[] {
  const out: string[] = [];
  for (const v of ['sat', 'slept', 'lay']) {
    for (let c = 0; c < 8; c++) out.push(`the cat ${v} on the deck .`);
    out.push(`the cat ${v} on the mast .`);
    out.push(`the cat ${v} on the hammock .`);
  }
  for (let c = 0; c < 6; c++) out.push('the parrot sat on the mast .');
  for (let c = 0; c < 2; c++) out.push('the parrot sat on the deck .');
  for (const S of ['captain', 'sailor']) {
    for (let c = 0; c < 3; c++) out.push(`the ${S} stood on the deck .`);
    out.push(`the ${S} slept on the hammock .`);
  }
  for (let c = 0; c < 3; c++) out.push('the ship is big .');
  for (let c = 0; c < 3; c++) out.push('the cat ate the fish .');
  return shuffle(out, rng(seed));
}

/** Text -> token numbers. Unknown words become -1. */
export function encode(text: string): number[] {
  return text
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w in id ? id[w] : -1));
}

/** "the cat sat on the mat ." -> ids with a leading "." so the model knows a sentence starts. */
export function seq(sent: string): number[] {
  return [0, ...encode(sent)];
}

export type Context = string | readonly (string | number)[];

/** The part of a text the model reads: from the last full stop on, at most T tokens. */
export function context(words: Context): number[] {
  let ids = (typeof words === 'string' ? encode(words) : words.map((w) => (typeof w === 'number' ? w : (id[w] ?? -1)))).filter(
    (i) => i >= 0,
  );
  const k = ids.lastIndexOf(0);
  ids = k >= 0 ? ids.slice(k) : [0, ...ids];
  return ids.slice(-T);
}

/** Turn scores into chances that add up to 1. `temp` divides the scores first. */
export function softmax(z: ArrayLike<number>, temp = 1): number[] {
  let m = -Infinity;
  for (let i = 0; i < z.length; i++) if (z[i] / temp > m) m = z[i] / temp;
  const e = new Array<number>(z.length);
  let s = 0;
  for (let i = 0; i < z.length; i++) {
    e[i] = Math.exp(z[i] / temp - m);
    s += e[i];
  }
  for (let i = 0; i < z.length; i++) e[i] /= s;
  return e;
}

/** Roll the dice: pick an index according to the chances in p. */
export function sample(p: ArrayLike<number>, r: Rng = Math.random): number {
  let x = r();
  let i = 0;
  for (; i < p.length - 1; i++) {
    x -= p[i];
    if (x <= 0) return i;
  }
  return i;
}

export interface TopItem {
  /** token number */
  i: number;
  /** the word */
  w: string;
  /** its chance */
  p: number;
}

/** The n most likely words. */
export function top(p: ArrayLike<number>, n = 5): TopItem[] {
  return Array.from(p, (v, i) => ({ i, w: vocab[i], p: v }))
    .sort((a, b) => b.p - a.p)
    .slice(0, n);
}

/* ---------- the model ---------- */

const PART_NAMES = ['E', 'P', 'Wq', 'Wk', 'Wv', 'Wo', 'W1', 'b1', 'W2', 'b2', 'U', 'bU'] as const;
export type PartName = (typeof PART_NAMES)[number];

const SIZES: Readonly<Record<PartName, number>> = {
  E: V * D,
  P: T * D,
  Wq: D * D,
  Wk: D * D,
  Wv: D * D,
  Wo: D * D,
  W1: D * HID,
  b1: HID,
  W2: HID * D,
  b2: D,
  U: D * V,
  bU: V,
};

type Mat = Float64Array[];
const mat = (r: number, c: number): Mat => Array.from({ length: r }, () => new Float64Array(c));

export interface ForwardOptions {
  /** every word may only look at itself (attention shares switched off) */
  noLook?: boolean;
  /** the attention output is dropped altogether */
  noAttn?: boolean;
  /** change the vector after attention (x1) at position t, in place, before the thinking layer. For figures that read the model; never used while training. */
  patch?: (x1: Float64Array, t: number) => void;
}

/** Every in-between value of one run, so the page can draw it. */
export interface Forward {
  ids: number[];
  T: number;
  /** input vectors: meaning + position */
  x0: Mat;
  q: Mat;
  k: Mat;
  v: Mat;
  /** attention shares, per head: att[head][reader][looked-at] */
  att: Mat[];
  /** raw attention scores, same shape */
  sc: Mat[];
  z: Mat;
  ao: Mat;
  /** after attention */
  x1: Mat;
  hp: Mat;
  /** the 32 switches */
  h: Mat;
  mo: Mat;
  /** after the thinking layer */
  x2: Mat;
  u: Mat | null;
  logits: Mat;
  /** chances for the next word at every position */
  probs: number[][];
  /** the run was changed from outside with `patch`, so its values do not belong to the weights */
  patched?: boolean;
}

export interface LoRA {
  r: number;
  A: Float64Array;
  B: Float64Array;
}

export interface LoRAGrad {
  A: Float64Array;
  B: Float64Array;
}

export interface WriteOptions {
  rng?: Rng;
  temp?: number;
  greedy?: boolean;
  /** stop after a full stop */
  stop?: boolean;
}

export class Model {
  /** number of parameters */
  readonly n: number;
  /** all parameters in one flat list */
  readonly w: Float64Array;
  /** where each part starts inside `w` */
  readonly off: Readonly<Record<PartName, number>>;
  readonly sz: Readonly<Record<PartName, number>> = SIZES;
  lora: LoRA | null = null;

  constructor(seed = 1) {
    let n = 0;
    const off = {} as Record<PartName, number>;
    for (const k of PART_NAMES) {
      off[k] = n;
      n += SIZES[k];
    }
    this.off = off;
    this.n = n;
    this.w = new Float64Array(n);
    const r = rng(seed);
    const fill = (k: PartName, s: number): void => {
      for (let i = 0; i < SIZES[k]; i++) this.w[off[k] + i] = randn(r) * s;
    };
    fill('E', 0.5);
    fill('P', 0.3);
    fill('Wq', 0.25);
    fill('Wk', 0.25);
    fill('Wv', 0.25);
    fill('Wo', 0.25);
    fill('W1', 0.25);
    fill('W2', 0.18);
    fill('U', 0.25);
  }

  static from(arr: ArrayLike<number>): Model {
    const m = new Model(1);
    m.w.set(arr);
    return m;
  }

  clone(): Model {
    const m = new Model(1);
    m.w.set(this.w);
    if (this.lora) m.lora = { r: this.lora.r, A: Float64Array.from(this.lora.A), B: Float64Array.from(this.lora.B) };
    return m;
  }

  /** LoRA on the output table U: U + A (D x r) * B (r x V). B starts at zero, so nothing changes until it trains. */
  addLoRA(rank = 2, seed = 5): this {
    const r = rng(seed);
    const A = new Float64Array(D * rank);
    for (let i = 0; i < A.length; i++) A[i] = randn(r) * 0.4;
    this.lora = { r: rank, A, B: new Float64Array(rank * V) };
    return this;
  }

  loraSize(): number {
    return this.lora ? this.lora.A.length + this.lora.B.length : 0;
  }

  /** Run the model on a list of token ids. */
  forward(ids: number[], opt?: ForwardOptions | null): Forward {
    const w = this.w;
    const o = this.off;
    const Tn = ids.length;
    const sq = Math.sqrt(DH);
    const x0 = mat(Tn, D),
      q = mat(Tn, D),
      k = mat(Tn, D),
      v = mat(Tn, D),
      z = mat(Tn, D),
      ao = mat(Tn, D),
      x1 = mat(Tn, D);
    const hp = mat(Tn, HID),
      h = mat(Tn, HID),
      mo = mat(Tn, D),
      x2 = mat(Tn, D),
      logits = mat(Tn, V);
    const probs = new Array<number[]>(Tn);
    const att: Mat[] = [];
    const sc: Mat[] = [];
    for (let t = 0; t < Tn; t++) {
      for (let j = 0; j < D; j++) x0[t][j] = w[o.E + ids[t] * D + j] + w[o.P + t * D + j];
      for (let j = 0; j < D; j++) {
        let a = 0,
          b = 0,
          c = 0;
        for (let i = 0; i < D; i++) {
          const xi = x0[t][i];
          a += xi * w[o.Wq + i * D + j];
          b += xi * w[o.Wk + i * D + j];
          c += xi * w[o.Wv + i * D + j];
        }
        q[t][j] = a;
        k[t][j] = b;
        v[t][j] = c;
      }
    }
    for (let hd = 0; hd < NH; hd++) {
      const A = mat(Tn, Tn),
        S = mat(Tn, Tn),
        b0 = hd * DH;
      for (let t = 0; t < Tn; t++) {
        let m = -Infinity;
        for (let s = 0; s <= t; s++) {
          let d = 0;
          for (let i = 0; i < DH; i++) d += q[t][b0 + i] * k[s][b0 + i];
          S[t][s] = d / sq;
          if (S[t][s] > m) m = S[t][s];
        }
        let sum = 0;
        for (let s = 0; s <= t; s++) {
          A[t][s] = opt?.noLook ? (s === t ? 1 : 0) : Math.exp(S[t][s] - m);
          sum += A[t][s];
        }
        for (let s = 0; s <= t; s++) {
          A[t][s] /= sum;
          for (let i = 0; i < DH; i++) z[t][b0 + i] += A[t][s] * v[s][b0 + i];
        }
      }
      att.push(A);
      sc.push(S);
    }
    const lora = this.lora;
    const u = lora ? mat(Tn, lora.r) : null;
    for (let t = 0; t < Tn; t++) {
      for (let j = 0; j < D; j++) {
        let a = 0;
        for (let i = 0; i < D; i++) a += z[t][i] * w[o.Wo + i * D + j];
        if (opt?.noAttn) a = 0;
        ao[t][j] = a;
        x1[t][j] = x0[t][j] + a;
      }
      opt?.patch?.(x1[t], t);
      for (let i = 0; i < HID; i++) {
        let a = w[o.b1 + i];
        for (let j = 0; j < D; j++) a += x1[t][j] * w[o.W1 + j * HID + i];
        hp[t][i] = a;
        h[t][i] = a > 0 ? a : 0;
      }
      for (let j = 0; j < D; j++) {
        let a = w[o.b2 + j];
        for (let i = 0; i < HID; i++) a += h[t][i] * w[o.W2 + i * D + j];
        mo[t][j] = a;
        x2[t][j] = x1[t][j] + a;
      }
      for (let c = 0; c < V; c++) {
        let a = w[o.bU + c];
        for (let j = 0; j < D; j++) a += x2[t][j] * w[o.U + j * V + c];
        logits[t][c] = a;
      }
      if (lora && u) {
        const { r, A, B } = lora;
        for (let g = 0; g < r; g++) {
          let a = 0;
          for (let j = 0; j < D; j++) a += x2[t][j] * A[j * r + g];
          u[t][g] = a;
        }
        for (let c = 0; c < V; c++) {
          let a = 0;
          for (let g = 0; g < r; g++) a += u[t][g] * B[g * V + c];
          logits[t][c] += a;
        }
      }
      probs[t] = softmax(logits[t]);
    }
    const out: Forward = { ids, T: Tn, x0, q, k, v, att, sc, z, ao, x1, hp, h, mo, x2, u, logits, probs };
    if (opt?.patch) out.patched = true;
    return out;
  }

  /** Chances for the next word after a context. */
  next(ctx: Context, opt?: ForwardOptions | null): number[] {
    const f = this.forward(context(ctx), opt);
    return f.probs[f.T - 1];
  }

  /** Score a vector from the middle of the model as if it were the final one (the "logit lens"). */
  readout(vec: ArrayLike<number>): number[] {
    const w = this.w,
      o = this.off;
    const z = new Array<number>(V);
    for (let c = 0; c < V; c++) {
      let a = w[o.bU + c];
      for (let j = 0; j < D; j++) a += vec[j] * w[o.U + j * V + c];
      z[c] = a;
    }
    return z;
  }

  /** The embedding row of token i. */
  emb(i: number): number[] {
    return Array.from(this.w.subarray(this.off.E + i * D, this.off.E + (i + 1) * D));
  }

  /**
   * Backpropagation. Adds the gradient of the loss of one sequence into `g` (and `gl` for LoRA).
   * `mask[t] = 0` skips a position. Returns [summed loss, positions counted].
   */
  backward(
    f: Forward,
    targets: number[],
    g: Float64Array | null,
    gl: LoRAGrad | null,
    scale: number,
    mask?: ArrayLike<number> | null,
  ): [number, number] {
    if (f.patched) throw new Error('a patched run cannot be trained');
    const w = this.w,
      o = this.off,
      Tn = f.T,
      sq = Math.sqrt(DH);
    let loss = 0,
      cnt = 0;
    const dx = mat(Tn, D),
      dz = mat(Tn, D),
      dq = mat(Tn, D),
      dk = mat(Tn, D),
      dv = mat(Tn, D);
    for (let t = 0; t < Tn; t++) {
      if (mask && !mask[t]) continue;
      const y = targets[t],
        p = f.probs[t];
      loss -= Math.log(Math.max(p[y], 1e-12));
      cnt++;
      const dl = new Float64Array(V);
      for (let c = 0; c < V; c++) dl[c] = (p[c] - (c === y ? 1 : 0)) * scale;
      const x2 = f.x2[t],
        d2 = dx[t];
      if (g) for (let c = 0; c < V; c++) g[o.bU + c] += dl[c];
      for (let j = 0; j < D; j++) {
        let a = 0;
        const xj = x2[j];
        for (let c = 0; c < V; c++) {
          if (g) g[o.U + j * V + c] += xj * dl[c];
          a += w[o.U + j * V + c] * dl[c];
        }
        d2[j] = a;
      }
      if (this.lora && f.u) {
        const { r, A, B } = this.lora;
        const du = new Float64Array(r);
        for (let q2 = 0; q2 < r; q2++) {
          let a = 0;
          for (let c = 0; c < V; c++) {
            a += B[q2 * V + c] * dl[c];
            if (gl) gl.B[q2 * V + c] += f.u[t][q2] * dl[c];
          }
          du[q2] = a;
        }
        for (let j = 0; j < D; j++) {
          for (let q2 = 0; q2 < r; q2++) {
            if (gl) gl.A[j * r + q2] += x2[j] * du[q2];
            d2[j] += A[j * r + q2] * du[q2];
          }
        }
      }
      if (!g) continue;
      // thinking layer (MLP)
      const dh = new Float64Array(HID),
        hh = f.h[t],
        x1 = f.x1[t];
      for (let i = 0; i < HID; i++) {
        let a = 0;
        for (let j = 0; j < D; j++) {
          g[o.W2 + i * D + j] += hh[i] * d2[j];
          a += w[o.W2 + i * D + j] * d2[j];
        }
        dh[i] = f.hp[t][i] > 0 ? a : 0;
      }
      for (let j = 0; j < D; j++) g[o.b2 + j] += d2[j];
      for (let i = 0; i < HID; i++) g[o.b1 + i] += dh[i];
      for (let j = 0; j < D; j++) {
        let a = 0;
        for (let i = 0; i < HID; i++) {
          g[o.W1 + j * HID + i] += x1[j] * dh[i];
          a += w[o.W1 + j * HID + i] * dh[i];
        }
        d2[j] += a; // d2 is now d(x1)
      }
      // attention output
      const zz = f.z[t];
      for (let i = 0; i < D; i++) {
        let a = 0;
        for (let j = 0; j < D; j++) {
          g[o.Wo + i * D + j] += zz[i] * d2[j];
          a += w[o.Wo + i * D + j] * d2[j];
        }
        dz[t][i] = a;
      }
    }
    if (g) {
      for (let hd = 0; hd < NH; hd++) {
        const b0 = hd * DH,
          A = f.att[hd];
        for (let t = 0; t < Tn; t++) {
          const da = new Float64Array(t + 1);
          let mean = 0;
          for (let s = 0; s <= t; s++) {
            let a = 0;
            for (let i = 0; i < DH; i++) {
              a += f.v[s][b0 + i] * dz[t][b0 + i];
              dv[s][b0 + i] += A[t][s] * dz[t][b0 + i];
            }
            da[s] = a;
            mean += A[t][s] * a;
          }
          for (let s = 0; s <= t; s++) {
            const ds = (A[t][s] * (da[s] - mean)) / sq;
            if (!ds) continue;
            for (let i = 0; i < DH; i++) {
              dq[t][b0 + i] += ds * f.k[s][b0 + i];
              dk[s][b0 + i] += ds * f.q[t][b0 + i];
            }
          }
        }
      }
      for (let t = 0; t < Tn; t++) {
        const x0 = f.x0[t],
          d0 = dx[t]; // d0 holds d(x1) = d(x0) through the shortcut
        const add = new Float64Array(D);
        for (let i = 0; i < D; i++) {
          let a = 0;
          const xi = x0[i];
          for (let j = 0; j < D; j++) {
            g[o.Wq + i * D + j] += xi * dq[t][j];
            g[o.Wk + i * D + j] += xi * dk[t][j];
            g[o.Wv + i * D + j] += xi * dv[t][j];
            a += w[o.Wq + i * D + j] * dq[t][j] + w[o.Wk + i * D + j] * dk[t][j] + w[o.Wv + i * D + j] * dv[t][j];
          }
          add[i] = a;
        }
        for (let i = 0; i < D; i++) {
          const d = d0[i] + add[i];
          g[o.E + f.ids[t] * D + i] += d;
          g[o.P + t * D + i] += d;
        }
      }
    }
    return [loss, cnt];
  }

  /** Average loss on a list of sentences (no learning). */
  loss(sents: readonly (string | number[])[]): number {
    let L = 0,
      n = 0;
    for (const s of sents) {
      const ids = typeof s === 'string' ? seq(s) : s;
      const f = this.forward(ids.slice(0, -1));
      for (let t = 0; t < f.T; t++) {
        L -= Math.log(Math.max(f.probs[t][ids[t + 1]], 1e-12));
        n++;
      }
    }
    return L / n;
  }

  /** The slope of the average loss of `sents` for every number, without changing anything. Returns the slope and the loss. */
  slope(sents: readonly (string | number[])[]): { g: Float64Array; loss: number } {
    const data = sents.map((s) => (typeof s === 'string' ? seq(s) : s));
    let N = 0;
    for (const s of data) N += s.length - 1;
    const g = new Float64Array(this.n);
    let L = 0;
    for (const s of data) L += this.backward(this.forward(s.slice(0, -1)), s.slice(1), g, null, 1 / N)[0];
    return { g, loss: L / N };
  }

  /** Write n words starting from a context. Returns token ids. */
  write(ctx: Context, n: number, opt: WriteOptions = {}): number[] {
    const r = opt.rng ?? Math.random;
    const out: number[] = [];
    let ids = context(ctx);
    for (let i = 0; i < n; i++) {
      const f = this.forward(ids);
      let p = f.probs[f.T - 1];
      if (opt.temp && opt.temp !== 1) p = softmax(f.logits[f.T - 1], opt.temp);
      const c = opt.greedy ? p.indexOf(Math.max(...p)) : sample(p, r);
      out.push(c);
      ids = context([...ids, c]);
      if (opt.stop && c === 0) break;
    }
    return out;
  }
}

/* ---------- training ---------- */

/** The Adam nudging rule: a separate, self-adjusting step size for each number. */
export class Adam {
  private readonly m: Float64Array;
  private readonly v: Float64Array;
  private t = 0;
  lr: number;

  constructor(n: number, lr = 0.02) {
    this.m = new Float64Array(n);
    this.v = new Float64Array(n);
    this.lr = lr;
  }

  step(w: Float64Array, g: Float64Array): void {
    this.t++;
    const b1 = 0.9,
      b2 = 0.999;
    const c1 = 1 - Math.pow(b1, this.t),
      c2 = 1 - Math.pow(b2, this.t);
    const m = this.m,
      v = this.v;
    for (let i = 0; i < w.length; i++) {
      const gi = g[i];
      m[i] = b1 * m[i] + (1 - b1) * gi;
      v[i] = b2 * v[i] + (1 - b2) * gi * gi;
      w[i] -= (this.lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
    }
  }
}

export interface TrainerOptions {
  batch?: number;
  lr?: number;
  /** weight decay: a gentle pull toward zero */
  wd?: number;
  seed?: number;
  /** 'full' trains every number, 'lora' only the plug-in */
  mode?: 'full' | 'lora';
  /** 'adam' (default) or 'plain': w -= lr × slope, the rule from the lesson Learning. Full mode only. */
  rule?: 'adam' | 'plain';
  /** limit on the slope size: a larger slope is scaled down to this length before the nudge. 0 = no limit. */
  clip?: number;
  /** add up the slopes of this many batches before one nudge (default 1). */
  accum?: number;
}

/** Walks through a list of sentences in shuffled batches, nudging the model once per batch. */
export class Trainer {
  readonly model: Model;
  readonly data: number[][];
  readonly bs: number;
  readonly mode: 'full' | 'lora';
  readonly rule: 'adam' | 'plain';
  readonly clip: number;
  readonly accum: number;
  steps = 0;
  wd: number;
  /** the slope size (length of the whole gradient) at the last nudge, before any limit */
  norm = 0;
  /** the optimiser for full training (its `lr` can be changed between steps) */
  readonly opt: Adam | null = null;
  private readonly oa: Adam | null = null;
  private readonly ob: Adam | null = null;
  private readonly r: Rng;
  private order: number[] = [];

  constructor(model: Model, sents: readonly (string | number[])[], opt: TrainerOptions = {}) {
    this.model = model;
    this.data = sents.map((s) => (typeof s === 'string' ? seq(s) : s));
    this.bs = opt.batch ?? 24;
    this.mode = opt.mode ?? 'full';
    this.r = rng(opt.seed ?? 9);
    this.wd = opt.wd ?? 0;
    this.rule = opt.rule ?? 'adam';
    this.clip = opt.clip ?? 0;
    this.accum = opt.accum ?? 1;
    if (this.mode === 'lora') {
      if (this.rule === 'plain') throw new Error("Trainer: rule 'plain' is for full mode only");
      const l = model.lora;
      if (!l) throw new Error('Trainer in lora mode needs a model with addLoRA() called first');
      this.oa = new Adam(l.A.length, opt.lr ?? 0.03);
      this.ob = new Adam(l.B.length, opt.lr ?? 0.03);
    } else {
      this.opt = new Adam(model.n, opt.lr ?? 0.02);
    }
  }

  /** the step size, for both rules */
  get lr(): number {
    return (this.opt ?? this.oa!).lr;
  }
  set lr(v: number) {
    for (const o of [this.opt, this.oa, this.ob]) if (o) o.lr = v;
  }

  /** One nudge. Returns the average loss of the batch before the nudge. */
  step(): number {
    const m = this.model;
    const batch: number[][] = [];
    while (batch.length < this.bs * this.accum) {
      if (!this.order.length)
        this.order = shuffle(
          this.data.map((_, i) => i),
          this.r,
        );
      batch.push(this.data[this.order.pop()!]);
    }
    let N = 0;
    for (const s of batch) N += s.length - 1;
    const full = this.mode === 'full';
    const g = full ? new Float64Array(m.n) : null;
    const gl: LoRAGrad | null = full || !m.lora ? null : { A: new Float64Array(m.lora.A.length), B: new Float64Array(m.lora.B.length) };
    let L = 0;
    for (const s of batch) {
      const f = m.forward(s.slice(0, -1));
      L += m.backward(f, s.slice(1), g, gl, 1 / N)[0];
    }
    const slopes = g ? [g] : gl ? [gl.A, gl.B] : [];
    let sq = 0;
    for (const a of slopes) for (let i = 0; i < a.length; i++) sq += a[i] * a[i];
    this.norm = Math.sqrt(sq);
    if (this.clip && this.norm > this.clip) {
      const k = this.clip / this.norm;
      for (const a of slopes) for (let i = 0; i < a.length; i++) a[i] *= k;
    }
    if (g && this.opt) {
      if (this.rule === 'plain') for (let i = 0; i < m.w.length; i++) m.w[i] -= this.opt.lr * g[i];
      else this.opt.step(m.w, g);
      if (this.wd) {
        const k = 1 - this.opt.lr * this.wd;
        for (let i = 0; i < m.w.length; i++) m.w[i] *= k;
      }
    } else if (gl && m.lora && this.oa && this.ob) {
      this.oa.step(m.lora.A, gl.A);
      this.ob.step(m.lora.B, gl.B);
    }
    this.steps++;
    return L / N;
  }
}

/* ---------- small maths helpers the page uses ---------- */

/** Flatten a set of vectors to 2D with principal component analysis (power iteration). */
export function pca2(rows: readonly (readonly number[])[]): number[][] {
  const n = rows.length,
    d = rows[0].length;
  const mean = new Array<number>(d).fill(0);
  rows.forEach((r) =>
    r.forEach((v, j) => {
      mean[j] += v / n;
    }),
  );
  const X = rows.map((r) => r.map((v, j) => v - mean[j]));
  const comp: number[][] = [];
  for (let c = 0; c < 2; c++) {
    let v = Array.from({ length: d }, (_, j) => Math.sin(j * 1.7 + c * 2.1) + 0.3);
    for (let it = 0; it < 60; it++) {
      const nv = new Array<number>(d).fill(0);
      for (const x of X) {
        let dt = 0;
        for (let j = 0; j < d; j++) dt += x[j] * v[j];
        for (let j = 0; j < d; j++) nv[j] += dt * x[j];
      }
      for (const p of comp) {
        let dt = 0;
        for (let j = 0; j < d; j++) dt += nv[j] * p[j];
        for (let j = 0; j < d; j++) nv[j] -= dt * p[j];
      }
      const len = Math.sqrt(nv.reduce((a, b) => a + b * b, 0)) || 1;
      v = nv.map((a) => a / len);
    }
    // fix the sign so the picture does not flip between runs
    let big = 0;
    for (let j = 1; j < d; j++) if (Math.abs(v[j]) > Math.abs(v[big])) big = j;
    if (v[big] < 0) v = v.map((a) => -a);
    comp.push(v);
  }
  return X.map((x) => comp.map((p) => x.reduce((a, b, j) => a + b * p[j], 0)));
}

export function dot(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** Likeness of two lists: 1 = same direction, 0 = unrelated, -1 = opposite. */
export function cos(a: ArrayLike<number>, b: ArrayLike<number>): number {
  return dot(a, b) / (Math.sqrt(dot(a, a) * dot(b, b)) || 1);
}
