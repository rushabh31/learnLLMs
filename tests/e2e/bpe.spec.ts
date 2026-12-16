import { expect, test, type Page } from '@playwright/test';
import { open, press } from './walk';

async function figure(page: Page, id: string) {
  await open(page, 'bpe');
  const step = await page.locator(`.view.on .step:has([data-fig="bpe-${id}"])`).getAttribute('data-step');
  await open(page, `bpe/${step}`);
  const host = page.locator(`.step.on [data-fig="bpe-${id}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  await expect(host).toBeVisible();
  return host;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
});

test('edits training counts, retains the current merge at depth and restarts', async ({ page }) => {
  const host = await figure(page, 'case');
  await host.getByRole('slider', { name: 'Copies of cap' }).focus();
  await page.keyboard.press('End');
  await host.getByRole('button', { name: 'Next' }).click();
  await expect(host.locator('.fig-say')).toContainText('p + ▮');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.locator('.bpe-step')).toHaveText('Joins tried: 1 / 3');
  await expect(host.locator('.bpe-tallies')).toContainText('p + ▮ · 10');
  await host.getByRole('button', { name: 'Restart' }).click();
  await expect(host.locator('.bpe-rail')).toContainText('No joins yet');
});

test('uses frozen rules to segment unseen catnap', async ({ page }) => {
  const host = await figure(page, 'read');
  for (let i = 0; i < 3; i++) await host.getByRole('button', { name: 'Next' }).click();
  await expect(host.locator('.bpe-tile')).toHaveText(['cat', 'n', 'a', 'p', '▮']);
  await expect(host.getByText('found no match')).toBeVisible();
});

for (const id of ['case', 'read']) {
  test(`the ${id} walkthrough disables unavailable controls and moves keyboard focus`, async ({ page }) => {
    const host = await figure(page, id);
    const back = host.getByRole('button', { name: 'Back', exact: true });
    const next = host.getByRole('button', { name: 'Next', exact: true });
    const restart = host.getByRole('button', { name: 'Restart', exact: true });
    const play = host.getByRole('button', { name: 'Play', exact: true });
    await expect(back).toHaveAttribute('disabled', '');
    await next.press('Enter');
    await back.press('Enter');
    await expect(next).toBeFocused();
    for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
    await expect(next).toHaveAttribute('disabled', '');
    await expect(play).toHaveAttribute('disabled', '');
    await expect(restart).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(back).toHaveAttribute('disabled', '');
    await expect(next).toBeEnabled();
  });
}
