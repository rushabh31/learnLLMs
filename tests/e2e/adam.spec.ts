import { expect, test } from '@playwright/test';
import { open, press } from './walk';

test('walks a negative slope by keyboard and keeps its step on depth change', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, 'adam');
  const step = await page.locator('.view.on .step:has([data-fig="adam-step"])').getAttribute('data-step');
  await open(page, `adam/${step}`);
  const host = page.locator('.step.on [data-fig="adam-step"]');
  if (!(await host.isVisible())) await press(page, 'next');
  await expect(host).toBeVisible();
  await host.getByRole('button', { name: '-2', exact: true }).click();
  const next = host.getByRole('button', { name: 'Next', exact: true });
  await next.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press('Enter');
  await expect(next).toBeDisabled();
  await expect(host.getByRole('button', { name: 'Restart', exact: true })).toBeFocused();
  await expect(host.locator('.fig-say')).toContainText('right to about 5.1');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.locator('.adam-guide')).toContainText('Step 13 of 13');
  await expect(host.locator('.adam-notation')).toBeVisible();
});

test('stretches the corrected observations and marks their original share', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, 'adam');
  const step = await page.locator('.view.on .step:has([data-fig="adam-empty"])').getAttribute('data-step');
  await open(page, `adam/${step}`);
  const host = page.locator('.step.on [data-fig="adam-empty"]');
  if (!(await host.isVisible())) await press(page, 'next');
  const strip = host.locator('.adam-shares > span').first();
  const original = (await strip.boundingBox())!.width;
  await host.getByRole('button', { name: 'Corrected' }).click();
  expect((await strip.boundingBox())!.width).toBeCloseTo(2 * original, 1);
  expect((await host.locator('.adam-original-fill').first().boundingBox())!.width).toBeCloseTo(original, 1);
  await host.getByRole('button', { name: 'Raw' }).click();
  expect((await strip.boundingBox())!.width).toBeCloseTo(original, 1);
  await expect(host.locator('.adam-original-fill')).toHaveCount(0);
});
