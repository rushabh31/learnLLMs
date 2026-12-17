import { expect, test } from '@playwright/test';
import { open, press } from './walk';

test('a learned update keeps its output when merged and its state at a new depth', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await open(page, 'lora');
  const step = await page.locator('.view.on .step:has([data-fig="lora-path"])').getAttribute('data-step');
  await open(page, `lora/${step}`);
  const host = page.locator('.step.on [data-fig="lora-path"]');
  if (!(await host.isVisible())) await press(page, 'next');
  await host.getByRole('button', { name: 'Learned preset' }).click();
  for (let i = 0; i < 3; i++) await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.getByText('[4, 0]', { exact: true })).toBeVisible();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.locator('.lora-count')).toHaveText('4/4 · Add');
  await expect(host.getByText('A: r × k')).toBeVisible();
  await host.getByRole('button', { name: 'Merged', exact: true }).click();
  await expect(host.getByText('[4, 0]', { exact: true })).toBeVisible();
  await expect(host.getByText('Copy W + BA', { exact: true })).toBeVisible();
  await host.getByRole('button', { name: 'Try equal inputs' }).click();
  await expect(host.getByText('[2, 2]', { exact: true })).toBeVisible();
  await host.getByRole('button', { name: 'Adapter on', exact: true }).click();
  await expect(host.getByText('[2, 2]', { exact: true })).toBeVisible();
});

test('traces the second merged row and keeps it selected at another depth', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await open(page, 'lora');
  const step = await page.locator('.view.on .step:has([data-fig="lora-merge"])').getAttribute('data-step');
  await open(page, `lora/${step}`);
  const host = page.locator('.step.on [data-fig="lora-merge"]');
  if (!(await host.isVisible())) await press(page, 'next');
  await host.getByRole('button', { name: 'Output 2' }).click();
  await host.getByRole('button', { name: 'Merged', exact: true }).click();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.getByRole('button', { name: 'Output 2' })).toHaveAttribute('aria-pressed', 'true');
  await expect(host.getByRole('button', { name: 'Merged', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(host.getByText('Merged = (−1) × 2 + 2 × 1 = 0')).toBeVisible();
});
