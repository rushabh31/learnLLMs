import { expect, test, type Page } from '@playwright/test';
import { open, press } from './walk';

async function figure(page: Page, id: string) {
  const paper = 'vision-transformer';
  await open(page, paper);
  const step = await page.locator(`.view.on .step:has([data-fig="vit-${id}"])`).getAttribute('data-step');
  await open(page, `${paper}/${step}`);
  const host = page.locator(`.step.on [data-fig="vit-${id}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  await expect(host).toBeVisible();
  return host;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
});

test('tracks the chosen patch through the encoder and keeps it at In full', async ({ page }) => {
  const host = await figure(page, 'reader');
  await host.getByRole('button', { name: 'Eye', exact: true }).click();
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.locator('.vit-count')).toHaveText('2/7 · Flatten');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.getByRole('button', { name: 'Eye', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(host.locator('.vit-shape')).toBeVisible();
  for (let i = 0; i < 5; i++) await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.getByText('Classifier', { exact: true })).toBeVisible();
  await host.getByRole('button', { name: 'Restart' }).click();
  await expect(host.locator('.vit-count')).toHaveText('1/7 · Cut');
});

test('retile the same picture into the three computed patch counts', async ({ page }) => {
  const host = await figure(page, 'grid');
  for (const [size, count] of [
    [32, 49],
    [8, 784],
    [16, 196],
  ]) {
    await host.getByRole('button', { name: `${size} px` }).click();
    await expect(host.getByText(`${count} patch tokens`)).toBeVisible();
  }
});

test('RGB projection keeps a fixed output width when patch width changes', async ({ page }) => {
  const host = await figure(page, 'shape');
  await expect(host.getByText('768 → 768 values')).toBeVisible();
  await host.getByRole('button', { name: '8 px' }).click();
  await expect(host.getByText('192 → 768 values')).toBeVisible();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.getByText('Encoder: (784 + 1) × 768 = 785 × 768')).toBeVisible();
});

test('brightening one pixel changes both signed outputs', async ({ page }) => {
  const host = await figure(page, 'projection');
  await expect(host.getByText('Output [0, 2]')).toBeVisible();
  await host.getByRole('slider', { name: 'Brightness' }).press('End');
  await expect(host.getByText('Output [1, 1]')).toBeVisible();
});

test('RGB drawing uses equal lengths for equal counts and keeps three planes visible', async ({ page }) => {
  const host = await figure(page, 'shape');
  const patch = host.locator('rect[aria-label="RGB patch"]');
  const input = host.locator('rect[aria-label="Input row"]');
  const output = host.locator('rect[aria-label="Output row"]');
  await expect(patch).toHaveCSS('stroke-width', '1.5px');
  await expect(input).toBeVisible();
  await expect(output).toHaveAttribute('width', (await input.getAttribute('width')) ?? '');
  for (const depth of [2, 3]) {
    await page.locator('.view.on .pg-depth').click();
    await page.locator(`#depth [data-depth="${depth}"]`).click();
    if (depth === 3) await expect(input).toBeHidden();
    for (const colour of ['Red', 'Green', 'Blue']) {
      const plane = host.locator(`rect[aria-label="${colour} plane"]`);
      await expect(plane).toBeVisible();
      await expect(plane).toHaveCSS('stroke-width', '1.5px');
    }
  }
});
