/** The numbers behind the Word2Vec figures. No DOM, so the unit test runs the same code as the page. */
import * as LM from '@/model/engine';

/** The `n` words whose lists point most nearly the same way as the list for `word`, best first, with their cosine. */
export function nearest(M: LM.Model, word: string, n = 3): [word: string, score: number][] {
  const list = M.emb(LM.id[word]);
  return LM.vocab
    .map((other, i): [string, number] => [other, LM.cos(list, M.emb(i))])
    .filter(([other]) => other !== word)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

/** Percent of questions answered exactly, as [CBOW, skip-gram]. Table 3: same training text, 640 numbers per word. */
export const results = { meaning: [24, 55], grammar: [64, 59] } as const;

export type V = readonly [number, number];
/** Invented points on a map, each [across, up]. */
export const map = {
  big: [1, 1],
  biggest: [1, 3],
  small: [3, 1],
  smallest: [3, 3],
  smaller: [3, 1.5],
} as const;
/** Where the step from big to biggest lands when it is taken from small. */
export const landing: V = [map.small[0] + map.biggest[0] - map.big[0], map.small[1] + map.biggest[1] - map.big[1]];
export const direction = (a: V, b: V) => {
  const products: V = [a[0] * b[0], a[1] * b[1]];
  const dot = products[0] + products[1];
  const aLength = Math.hypot(...a);
  const bLength = Math.hypot(...b);
  const lengths = aLength * bLength;
  return { products, dot, aLength, bLength, lengths, score: Math.min(1, dot / lengths) };
};
