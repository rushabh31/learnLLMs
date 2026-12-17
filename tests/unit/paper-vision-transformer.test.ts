import { expect, test } from 'vitest';
import { catPatches, flattenCatPatch, patchShape, project, rgbShape, transfer } from '../../content/papers/vision-transformer/maths';

test('patch counts, comparisons between patches, and dense attention entries with the class token', () => {
  expect([patchShape(32), patchShape(16), patchShape(8)]).toEqual([
    { side: 7, patches: 49, comparisons: 2401, rows: 50, entries: 2500 },
    { side: 14, patches: 196, comparisons: 38416, rows: 197, entries: 38809 },
    { side: 28, patches: 784, comparisons: 614656, rows: 785, entries: 616225 },
  ]);
  // the fine cut's caption says "sixteen times"
  expect(patchShape(8).comparisons / patchShape(16).comparisons).toBe(16);
});

test('one pixel changes both projected coordinates with their own weights', () => {
  expect(project([1, 0, 1, 0]).map((row) => row.sum)).toEqual([0, 2]);
  expect(project([1, 0.5, 1, 0]).map((row) => row.sum)).toEqual([0.5, 1.5]);
});

test('Table 2 comparisons retain the same-model transfer gap and distinct third model', () => {
  expect(transfer[1].mean - transfer[0].mean).toBeCloseTo(2.46);
  expect(transfer.map((row) => row.sd)).toEqual([0.02, 0.03, 0.04]);
  expect(transfer[2].model).toBe('ViT-H/14');
});

test('the mosaic yields all sixteen complete row-major pixel rows', () => {
  const flattened = Array.from({ length: 16 }, (_, index) => flattenCatPatch(index).join(''));
  expect(flattened).toEqual([
    '0001',
    '1011',
    '0111',
    '0010',
    '0101',
    '1121',
    '1112',
    '1010',
    '0100',
    '1311',
    '3111',
    '1000',
    '0000',
    '1111',
    '1111',
    '0000',
  ]);
  expect(flattened[catPatches.ear]).toBe('1011');
  expect(flattened[catPatches.eye]).toBe('1112');
  expect(flattened[catPatches.ground]).toBe('0000');
});

test('smaller patches make shorter inputs but more encoder rows', () => {
  expect([rgbShape(32), rgbShape(16), rgbShape(8)].map(({ flattened, rows, width }) => [flattened, rows, width])).toEqual([
    [3072, 50, 768],
    [768, 197, 768],
    [192, 785, 768],
  ]);
  expect(project([1, 1, 1, 0]).map(({ sum }) => sum)).toEqual([1, 1]);
  expect(project([0, 0, 1, 1]).map(({ sum }) => sum)).toEqual([-2, 0]);
});
