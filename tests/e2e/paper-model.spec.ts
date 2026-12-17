import { expect, test, type Page } from '@playwright/test';
import { open, press } from './walk';

const paper = 'attention-is-all-you-need';

async function figure(page: Page, name: string) {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await open(page, paper);
  const step = await page.locator(`.view.on .step:has([data-fig="aiayn-${name}"])`).getAttribute('data-step');
  await open(page, `${paper}/${step}`);
  const host = page.locator(`.step.on [data-fig="aiayn-${name}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  return host;
}

async function depth(page: Page, level: number): Promise<void> {
  await page.locator('.view.on .pg-depth').click();
  await page.locator(`#depth [data-depth="${level}"]`).click();
}

test('the direct view masks future words and reopens the previous query', async ({ page }) => {
  const direct = await figure(page, 'direct');
  await expect(direct.getByRole('button', { name: 'the₂' })).toHaveAttribute('aria-pressed', 'true');
  await direct.getByRole('button', { name: 'start', exact: true }).click();
  await expect(direct.locator('.tok.sel')).toContainText('100%');
  await expect(direct.locator('.tok.dim')).toHaveCount(5);
  await direct.getByRole('button', { name: 'Every look at once' }).click();
  const grid = direct.getByRole('table');
  await expect(grid.locator('td[aria-label="Future word blocked"]')).toHaveCount(15);
  await depth(page, 3);
  await expect(grid.locator('.active')).toContainText('start');
  await direct.getByRole('button', { name: 'One word at a time' }).click();
  await expect(direct.getByRole('button', { name: 'start', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await direct.getByRole('button', { name: 'Every look at once' }).click();
  await grid.getByRole('button', { name: 'cat' }).press('Enter');
  await expect(direct.getByRole('button', { name: 'cat' })).toBeFocused();
});

test('wiped stamps preserve the next-word distribution across shuffles', async ({ page }) => {
  const order = await figure(page, 'order');
  const stamps = order.locator('.tok:not(.blank) .s');
  await expect(stamps).toHaveText(['1', '2', '3', '4', '5']);
  await order.getByRole('button', { name: 'Wiped' }).click();
  await expect(stamps).toHaveText(['—', '—', '—', '—', '—']);
  await order.getByRole('button', { name: 'Shuffle' }).click();
  await expect(order.locator('.tok:not(.blank) .w')).toHaveText(['sat', 'the', 'on', 'cat', 'the']);
  await depth(page, 2);
  await expect(order.locator('.bar-row.hot u')).toBeVisible();
  await depth(page, 3);
  await expect(order.getByText('Largest change · 0.00 pp')).toBeVisible();
  await expect(stamps).toHaveText(['—', '—', '—', '—', '—']);
});

test('the equation uses a shared signed scale and reveals the blend calculation', async ({ page }) => {
  const eq = await figure(page, 'eq1');
  const track = eq.locator('.signed').first();
  const original = await track.locator('i').evaluate((el) => parseFloat(el.style.width));
  expect(original).toBeGreaterThan(0);
  await eq.getByRole('button', { name: 'Scale', exact: true }).click();
  const scaled = await track.locator('i').evaluate((el) => parseFloat(el.style.width));
  expect(original / scaled).toBeCloseTo(Math.sqrt(8));
  await depth(page, 2);
  await expect(eq.locator('.bar-row .v:visible')).toHaveCount(6);
  await eq.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(eq.locator('.signed')).toHaveCount(0);
  await eq.getByRole('button', { name: 'Mix', exact: true }).click();
  await depth(page, 3);
  await expect(eq.locator('.eq-detail')).toContainText('Their sum is');
  await expect(eq.getByRole('button', { name: 'Mix', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('keeps the selected key through the four attention calculations', async ({ page }) => {
  const eq = await figure(page, 'eq1');
  await depth(page, 3);
  const pairs = eq.getByRole('img', { name: /^Pair 1:/ });
  await expect(pairs).toHaveAccessibleName(/Pair 8: query .+, key .+/);
  await expect(pairs.locator('.eq-pair-slot.chosen')).toHaveCount(2);
  const key = eq.getByRole('button', { name: 'Last the', exact: true });
  await key.click();
  for (const part of ['Scale', 'Share', 'Mix']) {
    await eq.getByRole('button', { name: part, exact: true }).click();
    await expect(key).toHaveAttribute('aria-pressed', 'true');
  }
  await depth(page, 3);
  await expect(eq.locator('.eq-detail')).toContainText('the₂');
  await expect(key).toHaveAttribute('aria-pressed', 'true');
});

test('counts the full grid then checks the causal triangle', async ({ page }) => {
  const grid = await figure(page, 'pairs');
  await expect(grid.getByText('16 pairs', { exact: true })).toBeVisible();
  await grid.getByRole('button', { name: '8 words' }).click();
  await expect(grid.getByText('64 pairs', { exact: true })).toBeVisible();
  await grid.getByRole('button', { name: 'Look back only' }).click();
  await expect(grid.getByText('36 pairs', { exact: true })).toBeVisible();
});
