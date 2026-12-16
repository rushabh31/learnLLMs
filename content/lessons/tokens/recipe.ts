/** Byte-pair encoding on our own library. No DOM: the lesson's figures and tests/unit/lessons/tokens.test.ts run the same code. */
import * as LM from '@/model/engine';

/** Glue every neighbouring `a` + `b` in a word into one piece. */
export function glue(w: readonly string[], a: string, b: string): string[] {
  const o: string[] = [];
  for (let i = 0; i < w.length; i++) {
    if (w[i] === a && w[i + 1] === b) {
      o.push(a + b);
      i++;
    } else {
      o.push(w[i]);
    }
  }
  return o;
}

/** Two pieces and how often they stand side by side. */
export type Pair = readonly [a: string, b: string, count: number];

export interface Stage {
  /** every pair of neighbours, most common first; on a tie the pair seen first wins */
  pairs: readonly Pair[];
  /** how many of the library's distinct words are a single piece */
  whole: number;
}

export interface Run {
  /** the letters and marks the library uses */
  letters: number;
  /** how many distinct words the library has, the full stop included */
  words: number;
  /** stages[k] is the library after k glue steps; its first pair is the one glued next */
  stages: readonly Stage[];
}

let cached: Run | null = null;

/** Glue the most common pair of the library, again and again, until every word is one piece. Gluing never crosses a space. */
export function pieces(): Run {
  if (cached) return cached;
  const uses = new Map<string, number>();
  for (const s of LM.library()) for (const w of s.split(' ')) uses.set(w, (uses.get(w) ?? 0) + 1);
  let words = [...uses].map(([w, n]) => ({ p: w.split(''), n }));
  const letters = new Set(words.flatMap((w) => w.p)).size;
  const stages: Stage[] = [];
  for (;;) {
    const count = new Map<string, number>();
    for (const { p, n } of words)
      for (let i = 0; i < p.length - 1; i++) {
        const key = p[i] + ' ' + p[i + 1];
        count.set(key, (count.get(key) ?? 0) + n);
      }
    // a Map keeps first-seen order and sort is stable, which settles the ties
    const pairs = [...count].map(([key, n]): Pair => [...(key.split(' ') as [string, string]), n]).sort((x, y) => y[2] - x[2]);
    stages.push({ pairs, whole: words.filter((w) => w.p.length === 1).length });
    const best = pairs[0];
    if (!best) break;
    words = words.map((w) => ({ p: glue(w.p, best[0], best[1]), n: w.n }));
  }
  return (cached = { letters, words: uses.size, stages });
}

/** Cut one word with the first `k` glue steps, applied in order. Nothing is counted again. */
export function cut(word: string, k: number): string[] {
  let p = word.split('');
  for (const { pairs } of pieces().stages.slice(0, k)) p = glue(p, pairs[0][0], pairs[0][1]);
  return p;
}

/** The pieces mode of the first figure. */
export const PIECES = 40;

export type Way = 'letters' | 'pieces' | 'words';

/** One text cut one way: the tokens of each word (null when the dictionary has no token for it) and the dictionary's size. */
export function cutText(text: string, way: Way): { words: (string[] | null)[]; dictionary: number } {
  const words = text.split(' ');
  if (way === 'words') return { words: words.map((w) => (w in LM.id ? [w] : null)), dictionary: LM.V };
  const k = way === 'pieces' ? PIECES : 0;
  return { words: words.map((w) => cut(w, k)), dictionary: pieces().letters + k };
}
