import { expect, test } from '@playwright/test';

test('teaching diagrams follow depth and keep the lesson address stable', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.goto('/lessons/guess/');
  const demo = page.getByRole('figure', { name: 'How it works · Illustration' });
  const step = page.locator('.step.on');
  await expect(step).toBeAttached();
  const twoFaces = await step.evaluate((node) => getComputedStyle(node).getPropertyValue('--faces').trim() === '2');
  if (twoFaces) await page.locator('.pg-next').click();
  const next = demo.getByRole('button', { name: 'Next frame' });
  const replay = demo.getByRole('button', { name: 'Replay illustration' });
  await expect(demo).toBeVisible();
  const address = page.url();

  await expect(demo.getByText('1 of 2', { exact: true })).toBeVisible();
  await next.press('ArrowRight');
  await expect(demo.getByText('2 of 2', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(address);

  await page.locator('.pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(demo.getByText('3 of 3', { exact: true })).toBeVisible();
  await expect(demo.locator('.concept-equation')).toContainText('÷ 100 = 0.60');

  await replay.click();
  await expect(demo.getByText('1 of 3', { exact: true })).toBeVisible();
  await expect(demo.locator('.concept-equation')).toHaveText('P means next-word chance');
  await next.click();
  await expect(demo.getByText('2 of 3', { exact: true })).toBeVisible();
  await expect(demo.locator('.concept-equation')).toHaveText('P means next-word chance');
  await next.click();
  await expect(demo.locator('mark')).toHaveText('60');
  await expect(demo.locator('.concept-equation')).toContainText('÷ 100 = 0.60');
  await expect(page).toHaveURL(address);
});

test('Idea keeps the turn in the final monitoring curve', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.goto('/lessons/monitor/');
  const step = page.locator('.step.on');
  await expect(step).toBeAttached();
  const twoFaces = await step.evaluate((node) => getComputedStyle(node).getPropertyValue('--faces').trim() === '2');
  if (twoFaces) await page.locator('.pg-next').click();

  const demo = page.getByRole('figure', { name: 'How it works · Illustration' });
  await demo.getByRole('button', { name: 'Next frame' }).click();
  await expect(demo.getByText('2 of 2', { exact: true })).toBeVisible();
  await expect(demo.locator('.concept-frame[data-active] svg circle')).toHaveCount(3);
  await expect(demo.locator('.concept-plot-value')).toHaveCount(0);
});
