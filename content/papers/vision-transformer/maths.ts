/** Compare dense attention shapes at a fixed teaching resolution. */
export function patchShape(size: 32 | 16 | 8) {
  const side = 224 / size;
  const patches = side ** 2;
  const rows = patches + 1;
  return { side, patches, comparisons: patches ** 2, rows, entries: rows ** 2 };
}

export const weights = [
  [1, 1, -1, -1],
  [1, -1, 1, -1],
] as const;

/** Apply the two disclosed weight rows with zero bias. */
export function project(pixels: readonly number[]) {
  return weights.map((row) => {
    const terms = row.map((weight, index) => weight * pixels[index]);
    return { terms, sum: terms.reduce((a, b) => a + b, 0) };
  });
}

/** ImageNet accuracy from Table 2, as percentages with standard deviations. */
export const transfer = [
  { source: 'ImageNet-21k', model: 'ViT-L/16', mean: 85.3, sd: 0.02 },
  { source: 'JFT-300M', model: 'ViT-L/16', mean: 87.76, sd: 0.03 },
  { source: 'JFT-300M', model: 'ViT-H/14', mean: 88.55, sd: 0.04 },
] as const;

/** Eight-by-eight teaching image. Each digit indexes one colour in the mosaic palette. */
export const catPixels = ['00100100', '01111110', '01111110', '01211210', '01133110', '00111100', '00111100', '00111100'] as const;

export const catPatches = { ear: 1, eye: 6, ground: 15 } as const;
const patchesAcross = 4;
const patchWidth = catPixels.length / patchesAcross;

/** Flatten the indexed patch in top-left, top-right, bottom-left, bottom-right order. */
export function flattenCatPatch(index: number): number[] {
  const x = (index % patchesAcross) * patchWidth;
  const y = Math.floor(index / patchesAcross) * patchWidth;
  return catPixels.slice(y, y + patchWidth).flatMap((row) => [...row.slice(x, x + patchWidth)].map(Number));
}

/** RGB arithmetic for a fixed-width example encoder. */
export function rgbShape(size: 32 | 16 | 8) {
  const { patches, rows } = patchShape(size);
  const channels = 3;
  const width = 768;
  return { channels, width, area: size ** 2, flattened: size ** 2 * channels, patches, rows };
}
