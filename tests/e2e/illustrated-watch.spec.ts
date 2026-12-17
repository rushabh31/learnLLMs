import { expect, test, type Page } from '@playwright/test';
import { open } from './walk';

async function watch(page: Page, slug: string, id: string) {
  await open(page, slug);
  await page.locator('.view.on .paper-watch').click();
  return page.locator(`.step.on [data-fig="${id}"]`);
}

test.use({ reducedMotion: 'reduce', viewport: { width: 320, height: 568 } });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
});

test('BPE reads the held-out word without a word-end rule in the middle', async ({ page }) => {
  const fig = await watch(page, 'bpe', 'bpe-case');
  await fig.getByRole('slider', { name: 'Copies of cap' }).press('End');
  const next = fig.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await expect(fig.locator('.bpe-race-winner')).toContainText('p + ▮');
  await next.click();
  await expect(fig.locator('.bpe-rail')).toContainText('p + ▮');
  await expect(fig.getByText('Read caps').locator('..').locator('.bpe-tile')).toHaveText(['ca', 'p', 's', '▮']);
});

test('a ranking swap moves the comparison wins between reply slips', async ({ page }) => {
  const fig = await watch(page, 'instructgpt', 'ig-route');
  const next = fig.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await next.click();
  const wins = (reply: string) => fig.locator(`[data-reply="${reply}"] .ig-wins i`);
  await expect(wins('A')).toHaveCount(2);
  await expect(wins('B')).toHaveCount(1);
  await fig.getByRole('button', { name: 'Swap first two' }).click();
  await expect(wins('A')).toHaveCount(1);
  await expect(wins('B')).toHaveCount(2);
});
