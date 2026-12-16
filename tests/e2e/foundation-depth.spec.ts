import { expect, test } from '@playwright/test';
import { open, press } from './walk';

test('depth keeps the learner’s guess and explains the original distribution', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await open(page, 'guess');
  const step = await page.locator('.view.on .step:has([data-fig="guess-you"])').getAttribute('data-step');
  await open(page, `guess/${step}`);
  const figure = page.locator('.step.on [data-fig="guess-you"]');
  if (!(await figure.isVisible())) await press(page, 'next');
  const roof = figure.getByRole('button', { name: 'roof', exact: true });
  await roof.click();
  await expect(figure.locator('.fig-say')).toContainText('You picked roof');
  for (const [depth, caption] of [
    ['2', 'other tokens are omitted'],
    ['3', 'percentage points'],
  ]) {
    await page.locator('.view.on .pg-depth').click();
    await page.locator(`#depth [data-depth="${depth}"]`).click();
    await expect(figure.locator('.fig-say')).toContainText(caption);
    await expect(roof).toHaveAttribute('aria-pressed', 'true');
    await expect(figure.locator('.tok.blank')).toHaveText('roof');
    await expect(figure.locator('.guess-link strong')).toContainText(depth === '2' ? 'omitted' : 'pts');
  }
});

test('undoing one merge restores the preceding dictionary and cut', async ({ page }) => {
  await open(page, 'tokens');
  const step = await page.locator('.view.on .step:has([data-fig="tok-bpe"])').getAttribute('data-step');
  await open(page, `tokens/${step}`);
  const figure = page.locator('.step.on [data-fig="tok-bpe"]');
  if (!(await figure.isVisible())) await press(page, 'next');
  const pieces = figure.locator('.fig-side .bpe-word > span');
  const state = await pieces.allTextContents();
  const merge = figure.getByRole('button', { name: 'Glue the most common pair' });
  const undo = figure.getByRole('button', { name: 'Undo merge' });
  await expect(undo).toBeDisabled();
  await merge.click();
  await expect(undo).toBeEnabled();
  await expect(pieces).toHaveCount(40);
  await undo.click();
  await expect(pieces).toHaveText(state);
  await expect(undo).toBeDisabled();
});

test('the trip keeps one watched candidate as its vector changes', async ({ page }) => {
  await open(page, 'inside');
  const step = await page.locator('.view.on .step:has([data-fig="trip"])').getAttribute('data-step');
  await open(page, `inside/${step}`);
  const figure = page.locator('.step.on [data-fig="trip"]');
  if (!(await figure.isVisible())) await press(page, 'next');
  const watch = figure.locator('.trip-watch');
  await expect(watch).toContainText('No vector yet');
  await figure.getByRole('button', { name: '2. Look up vectors', exact: true }).click();
  await expect(watch).toContainText('Provisional');
  await figure.getByRole('button', { name: '5. Score every word', exact: true }).click();
  await expect(watch).toContainText('Final');
  await expect(watch).toContainText('Tracking mat');
});
