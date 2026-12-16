import { expect, test, type Page } from '@playwright/test';
import { open, press } from './walk';

async function showFigure(page: Page, lesson: string, id: string) {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
  await open(page, lesson);
  const step = await page.locator(`.view.on .step:has([data-fig="${id}"])`).getAttribute('data-step');
  await open(page, `${lesson}/${step}`);
  const figure = page.locator(`.step.on [data-fig="${id}"]`);
  if (!(await figure.isVisible())) await press(page, 'next');
  await expect(figure).toHaveAttribute('data-on', '1');
  return figure;
}

test.use({ reducedMotion: 'reduce' });

test('the working can be revealed by successive Space presses', async ({ page }) => {
  const figure = await showFigure(page, 'reason', 'scratch');
  await figure.getByRole('button', { name: 'Think first' }).click();
  await figure.getByRole('button', { name: 'Write the next step' }).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Space');
  await expect(figure.getByRole('button', { name: 'Watch again' })).toBeFocused();
  await expect(figure.locator('.story')).toContainText('70 hours');
});

test('depth exposes LoRA dimensions without changing the selected rank', async ({ page }) => {
  const figure = await showFigure(page, 'finetune', 'lora');
  await figure.getByRole('slider', { name: 'Rank' }).press('End');
  const dimensions = figure.getByText('B: 8 × 43', { exact: true });
  await expect(dimensions).toBeVisible();
  expect(
    await dimensions.evaluate((label) => {
      const text = label.getBoundingClientRect();
      const chart = label.closest('svg')!.getBoundingClientRect();
      return text.left >= chart.left && text.right <= chart.right && text.bottom <= chart.bottom;
    }),
  ).toBe(true);
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="1"]').click();
  await expect(dimensions).toBeHidden();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="2"]').click();
  await expect(dimensions).toBeVisible();
  await expect(figure.getByRole('slider', { name: 'Rank' })).toHaveValue('8');
});
