export type V = readonly [number, number];
export const sentence = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
export const neighbors = (radius: number): number[] => sentence.flatMap((_, i) => (i !== 2 && Math.abs(i - 2) <= radius ? [i] : []));
export const vector = (word: string, cat = 4): V => (word === 'cat' ? [cat, 2] : word === 'on' ? [0, 4] : [2, 1]);
export const sum = (rows: V[], lane: 0 | 1): number => rows.reduce((total, row) => total + row[lane], 0);
export const mean = (rows: V[]): V => [sum(rows, 0) / rows.length, sum(rows, 1) / rows.length];
export const results = { Meaning: [24, 55], Grammar: [64, 59] } as const;
export const analogy = {
  big: [1, 1],
  small: [3, 1],
  smallest: [2, 2],
  smaller: [3, 1.5],
} as const;
export const offset = (height: number): V => [0, height - analogy.big[1]];
export const goal = (height: number): V => [analogy.small[0] + offset(height)[0], analogy.small[1] + offset(height)[1]];
export const direction = (a: V, b: V) => {
  const products: V = [a[0] * b[0], a[1] * b[1]];
  const squares = ([x, y]: V): V => [x * x, y * y];
  const aSquares = squares(a);
  const bSquares = squares(b);
  const aArea = aSquares[0] + aSquares[1];
  const bArea = bSquares[0] + bSquares[1];
  const aLength = Math.sqrt(aArea);
  const bLength = Math.sqrt(bArea);
  const dot = products[0] + products[1];
  const denominator = aLength * bLength;
  return { products, aSquares, bSquares, aArea, bArea, aLength, bLength, dot, denominator, score: Math.min(1, dot / denominator) };
};
