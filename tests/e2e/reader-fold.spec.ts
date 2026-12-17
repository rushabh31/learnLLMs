import { expect, test } from '@playwright/test';
import { open, press } from './walk';

test('a diagram survives unfolding to a split view and folding back', async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 538 });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
  await open(page, 'guess');
  await press(page, 'next');
  const step = page.locator('.step.on');
  const next = step.getByRole('button', { name: 'Next frame' });
  await next.click();
  await expect(step.locator('.concept-count')).toHaveText('2 of 3');
  await page.setViewportSize({ width: 1120, height: 800 });
  await expect(step.locator('.step-text')).toBeVisible();
  await expect(next).toBeVisible();
  await page.setViewportSize({ width: 380, height: 538 });
  await expect(next).toBeVisible();
  await expect(step.locator('.concept-count')).toHaveText('2 of 3');
  await next.click();
  await expect(step.locator('.concept-count')).toHaveText('3 of 3');
  await press(page, 'back');
  await expect(step.locator('.step-text')).toBeVisible();
});
