import { expect, test } from 'vitest';
import { contributions, end, join, measured, read, train } from '../../content/papers/bpe/model';

test('counts frequency-weighted neighbours and shortens the corpus', () => {
  const { frames, rules } = train(2);
  expect(rules).toEqual([
    { pair: ['c', 'a'], count: 10 },
    { pair: ['ca', 't'], count: 8 },
    { pair: ['cat', end], count: 5 },
  ]);
  expect(frames.map(({ total }) => total)).toEqual([47, 37, 29, 24]);
  expect(train(9).rules[1]).toEqual({ pair: ['p', end], count: 10 });
  expect(train(2, 50).frames.at(-1)?.candidates).toEqual([]);
});

test('the joins the storyboard shows, in order', () => {
  expect(train(2).rules.map(({ pair }) => pair.join(''))).toEqual(['ca', 'cat', 'cat' + end]);
  expect(train(2).frames[0].candidates[1]).toEqual({ pair: ['a', 't'], count: 8 });
  expect(train(9).rules.map(({ pair }) => pair)).toEqual([
    ['c', 'a'],
    ['p', end],
    ['ca', 'p' + end],
  ]);
});

test('applies frozen rules with the word-end boundary and skips absent pairs', () => {
  const { rules } = train(2);
  expect(read('cat', rules).at(-1)).toEqual(['cat' + end]);
  expect(read('cats', rules).at(-1)).toEqual(['cat', 's', end]);
  expect(read('catnap', rules).at(-1)).toEqual(['cat', 'n', 'a', 'p', end]);
  expect(join(['a', 'a', 'a'], ['a', 'a'])).toEqual(['aa', 'a']);
});

test('matches the paper’s Table 2 English–German ensemble values', () => {
  expect(measured.rare.values).toEqual([36.8, 41.8]);
  expect(measured.unseen.values).toEqual([36.8, 33.6]);
  expect(measured.bleu.values).toEqual([24.2, 24.7]);
});

test('separates hit counts from replacements and retallies current spellings', () => {
  const { frames } = train(2);
  const counts = (frame: number, pair: readonly [string, string]) => contributions(frames[frame].rows, pair).map(({ total }) => total);
  expect(counts(0, ['c', 'a'])).toEqual([5, 3, 2, 0]);
  expect(counts(0, ['a', 't'])).toEqual([5, 3, 0, 0]);
  expect(counts(1, ['a', 't'])).toEqual([0, 0, 0, 0]);
  expect(counts(1, ['ca', 't'])).toEqual([5, 3, 0, 0]);
  const tiles = ['a', 'a', 'a', end];
  expect(contributions([{ word: 'aaa', count: 1, tiles }], ['a', 'a'])[0].hits).toBe(2);
  expect(tiles.length - join(tiles, ['a', 'a']).length).toBe(1);
});
