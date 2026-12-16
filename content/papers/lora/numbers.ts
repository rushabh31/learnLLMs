export function project(second: number, learned = true) {
  const ax = 2 - second;
  const effect = learned ? [2, -1] : [0, 0];
  const product = effect.map((v) => [v, -v || 0]);
  const merged = product.map((row, i) => row.map((v, j) => v + Number(i === j)));
  const update = effect.map((v) => v * ax || 0);
  const input = [2, second];
  const split = input.map((v, i) => v + update[i]);
  const folded = merged.map(([a, b]) => a * input[0] + b * input[1]);
  return { ax, product, merged, update, input, split, folded };
}

export function sizes(rank: number, projections: number) {
  return { base: 64 ** 2 * projections, adapter: rank * (64 + 64) * projections };
}

export const baseline = { millions: 175255.8, scores: [73.8, 89.5] };
export const adapters = [
  { millions: 4.7, scores: [73.4, 91.7] },
  { millions: 37.7, scores: [74, 91.6] },
];
