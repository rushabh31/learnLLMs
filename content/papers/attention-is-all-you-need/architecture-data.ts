/** Invented attention shares and whole-word tokens for the translation illustration. */
export const english = ['The', 'cat', 'sleeps'] as const;
export const german = ['Die', 'Katze', 'schläft', 'stop'] as const;
export const vocab = ['Katze', 'Maus', 'Frau'] as const;
export const logits = [7, 2, 1].map(Math.log);
export const softmax = (scores: readonly number[]): number[] => {
  const weights = scores.map((score) => Math.exp(score - Math.max(...scores)));
  return weights.map((weight) => weight / weights.reduce((a, b) => a + b, 0));
};
export const prefix = (n: number): string[] => ['start', ...german.slice(0, Math.min(3, n))];
export const keysFor = (row: number, width: number): boolean[] => Array.from({ length: width }, (_, key) => key <= row);
export const heads = [
  [
    [65, 25, 10],
    [15, 60, 25],
    [10, 65, 25],
  ],
  [
    [30, 25, 45],
    [40, 15, 45],
    [45, 15, 40],
  ],
];
export const bridge = [10, 75, 15];
