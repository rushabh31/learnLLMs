/** The end-of-word symbol, as in Section 3.2 of the paper. Figures draw it as a grey dot, never as this character. */
export const end = '·';
export const words = ['cat', 'cats', 'cap', 'nap'] as const;
export type Pair = readonly [string, string];
export type Row = { word: string; count: number; tiles: string[] };
export type Rule = { pair: Pair; count: number };
const letters = (word: string): string[] => [...word, end];

export function matches(tiles: readonly string[], i: number, pair?: Pair): boolean {
  return !!pair && tiles[i] === pair[0] && tiles[i + 1] === pair[1];
}

export function join(tiles: readonly string[], pair: Pair): string[] {
  const next: string[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (matches(tiles, i, pair)) {
      next.push(tiles[i] + tiles[i + 1]);
      i++;
    } else next.push(tiles[i]);
  }
  return next;
}

export function train(cap: number, budget = 3) {
  let rows: Row[] = words.map((word, i) => ({ word, count: [5, 3, cap, 1][i], tiles: letters(word) }));
  const rules: Rule[] = [];
  const frames = Array.from({ length: budget + 1 }, () => {
    const counts = new Map<string, Rule>();
    rows.forEach(({ count, tiles }) => {
      for (let i = 0; i < tiles.length - 1; i++) {
        const pair = [tiles[i], tiles[i + 1]] as const;
        const key = JSON.stringify(pair);
        const prior = counts.get(key);
        counts.set(key, { pair, count: count + (prior?.count ?? 0) });
      }
    });
    const candidates = [...counts.values()].sort((a, b) => b.count - a.count);
    const frame = { rows, candidates, total: rows.reduce((sum, row) => sum + row.count * row.tiles.length, 0) };
    const winner = candidates[0];
    if (winner) rows = rows.map((row) => ({ ...row, tiles: join(row.tiles, winner.pair) }));
    return frame;
  });
  const used = frames.slice(0, budget).filter((frame) => frame.candidates.length);
  used.forEach((frame) => rules.push(frame.candidates[0]));
  return { frames: frames.slice(0, rules.length + 1), rules };
}

export function read(word: string, rules: readonly Rule[]): string[][] {
  const frames = [letters(word)];
  rules.forEach(({ pair }) => frames.push(join(frames[frames.length - 1], pair)));
  return frames;
}

export const measured = {
  rare: { label: 'Rare words', unit: 'Rare words right (score out of 100)', values: [36.8, 41.8] },
  unseen: { label: 'Never-seen words', unit: 'Never-seen words right (score out of 100)', values: [36.8, 33.6] },
  bleu: { label: 'Whole test', unit: 'Whole test set (BLEU score)', values: [24.2, 24.7] },
};

export function contributions(rows: readonly Row[], pair: Pair) {
  return rows.map(({ word, count, tiles }) => {
    const hits = tiles.filter((_, i) => matches(tiles, i, pair)).length;
    return { word, count, tiles, hits, total: count * hits };
  });
}
