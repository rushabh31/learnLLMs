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
  await expect(host.locator('.vit-count')).toHaveText('2/6 · Flatten');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.getByRole('button', { name: 'Eye', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(host.locator('.vit-shape')).toBeVisible();
  for (let i = 0; i < 4; i++) await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.getByText('Classifier', { exact: true })).toBeVisible();
  await host.getByRole('button', { name: 'Restart' }).click();
  await expect(host.locator('.vit-count')).toHaveText('1/6 · Cut');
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
