/** The model taught ten sentences, for the beam search of the lesson "choose". No DOM: the figure and tests/unit/lessons/choose.test.ts run the same code. */
import * as LM from '@/model/engine';
import { beam, tune } from '@/visuals/recipes';
import { model } from '@/visuals/shared';

/** The ten sentences, each with how many times it appears. */
export const TAUGHT: readonly (readonly [sentence: string, times: number])[] = [
  ['the dog ate the bone .', 4],
  ['the cat sat on the mat .', 2],
  ['the cat sat on the sofa .', 1],
  ['the cat slept on the bed .', 1],
  ['the cat slept on the box .', 1],
  ['the cat lay on the floor .', 1],
];

export const TEN: readonly string[] = TAUGHT.flatMap(([s, n]) => Array<string>(n).fill(s));

let trained: LM.Model | null = null;

/** A copy of the shipped model that has then learned the ten sentences. Shared: clone it before training. */
export function trap(): LM.Model {
  return (trained ??= tune(model(), TEN, { steps: 200, lr: 0.01, batch: 10, seed: 9 }));
}

export interface Node {
  w: string;
  /** the chance of the sentence so far, this word included */
  p: number;
}

/** "the", then `first`, then the likeliest word every time until the full stop: each word with the chance of the sentence so far. */
export function path(first: string, m: LM.Model = trap()): Node[] {
  const out: Node[] = [{ w: first, p: m.next(['the'])[LM.id[first]] }];
  while (out.length < LM.T && out[out.length - 1].w !== '.') {
    const best = LM.top(m.next(['the', ...out.map((n) => n.w)]), 1)[0];
    out.push({ w: best.w, p: out[out.length - 1].p * best.p });
  }
  return out;
}

/** Every way a sentence of the library can begin, and those from which greedy and a beam of 3 write different things, on the shipped model. */
export function greedyAgainstBeam(): { starts: number; differ: string[] } {
  const starts = new Set<string>();
  for (const s of LM.library()) {
    const w = s.split(' ');
    for (let t = 1; t < w.length; t++) starts.add(w.slice(0, t).join(' '));
  }
  const M = model();
  const write = (s: string, width: number): string => beam(M, s, width)[0].ids.join();
  return { starts: starts.size, differ: [...starts].filter((s) => write(s, 1) !== write(s, 3)) };
}
