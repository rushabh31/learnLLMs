import { expect, test } from '@playwright/test';
import { open, press } from './walk';

test('widens a skip-gram window and retains both repeated positions across depths', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, 'word2vec');
  const step = await page.locator('.view.on .step:has([data-fig="word2vec-window"])').getAttribute('data-step');
  await open(page, `word2vec/${step}`);
  const fig = page.locator('.step.on [data-fig="word2vec-window"]');
  if (!(await fig.isVisible())) await press(page, 'next');
  const next = fig.getByRole('button', { name: 'Next', exact: true });
  await next.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  await expect(next).toBeDisabled();
  await expect(fig.getByRole('button', { name: 'Restart' })).toBeFocused();
  await fig.getByRole('slider', { name: 'Window radius' }).press('End');
  await expect(fig.locator('.w2-window-target').filter({ hasText: /^the$/ })).toHaveCount(2);
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(fig.getByText('4 separate prediction pairs')).toBeVisible();
  await expect(fig.getByText(/Window R = 2/)).toBeVisible();
});

test('describes only the current radius and shows the candidate ray at Idea', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '2'));
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, 'word2vec');
  const average = await page.locator('.view.on .step:has([data-fig="word2vec-average"])').getAttribute('data-step');
  await open(page, `word2vec/${average}`);
  const fig = page.locator('.step.on [data-fig="word2vec-average"]');
  if (!(await fig.isVisible())) await press(page, 'next');
  await expect(fig.locator('.fig-say')).toContainText('Cat and on');
  await fig.getByRole('slider', { name: 'Clue radius' }).press('End');
  await expect(fig.locator('.fig-say')).toContainText('Each “the”');

  const arrow = await page.locator('.view.on .step:has([data-fig="word2vec-arrow"])').getAttribute('data-step');
  await open(page, `word2vec/${arrow}`);
  const arrowFig = page.locator('.step.on [data-fig="word2vec-arrow"]');
  if (!(await arrowFig.isVisible())) await press(page, 'next');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="1"]').click();
  const next = arrowFig.getByRole('button', { name: 'Next', exact: true });
  for (let i = 0; i < 11; i++) await next.click();
  await expect(arrowFig.locator('.w2-ray')).toBeVisible();
});
