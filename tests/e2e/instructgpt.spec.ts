import { expect, test, type Page } from '@playwright/test';
import { open, press } from './walk';

async function figure(page: Page, id: string) {
  await open(page, 'instructgpt');
  const step = await page.locator(`.view.on .step:has([data-fig="${id}"])`).getAttribute('data-step');
  await open(page, `instructgpt/${step}`);
  const host = page.locator(`.step.on [data-fig="${id}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  return host;
}

test('ranking pairs retain order through a depth change', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  const host = await figure(page, 'ig-route');
  await expect(host.getByRole('button', { name: 'Back' })).toBeDisabled();
  await host.getByRole('button', { name: 'Next', exact: true }).press('Enter');
  await host.getByRole('button', { name: 'Swap first two' }).press('Enter');
  await host.getByRole('button', { name: 'Next', exact: true }).press('Enter');
  await expect(host.locator('.ig-pair').first()).toHaveText('Bbeats →A');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.locator('.ig-count')).toHaveText('Step 3 of 5');
  await expect(host.locator('.ig-pair').first()).toHaveText('Bbeats →A');
  await expect(host.getByText('Count each pair once', { exact: false })).toBeVisible();
});

test('a score shift preserves the gap and reversing the human winner changes it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  const host = await figure(page, 'ig-loss');
  await expect(host.locator('.ig-answer')).toHaveText('1 point');
  await host.getByRole('button', { name: 'Both +1' }).click();
  await expect(host.locator('.ig-answer')).toHaveText('1 point');
  await host.getByRole('button', { name: 'B wins' }).click();
  await expect(host.locator('.ig-answer')).toHaveText('−1 point');
  const next = host.getByRole('button', { name: 'Next', exact: true });
  for (let i = 0; i < 5; i++) await next.click();
  await expect(host.locator('.ig-answer')).toHaveText('1.313 cost');
});

test('addition strips have width and the preference bracket starts at 71%', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
  const loss = await figure(page, 'ig-loss');
  const next = loss.getByRole('button', { name: 'Next', exact: true });
  for (let i = 1; i < 9; i++) {
    await next.click();
    if (i === 2 || i === 8) {
      const widths = await loss
        .locator('.ig-add-strip')
        .evaluateAll((strips) => strips.map((strip) => strip.getBoundingClientRect().width));
      expect(widths.length).toBe(i === 2 ? 2 : 3);
      expect(widths.every((width) => width > 0)).toBe(true);
    }
  }
  const evidence = await figure(page, 'ig-results');
  const bracket = evidence.locator('.ig-gap span');
  await expect(bracket).toBeVisible();
  expect(await bracket.evaluate((span) => (span as HTMLElement).style.marginLeft)).toBe('71%');
});

test('both drift readings are shown and equal chances leave a genuine zero', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  const host = await figure(page, 'ig-drift');
  await expect(host.getByRole('button', { name: 'PPO-ptx' })).toBeVisible();
  const next = host.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await expect(host.locator('.ig-growth-current')).toHaveText(['A: 0.405 ← 1.5', 'B: −0.693 ← 0.5']);
  await next.click();
  await next.click();
  expect(
    await host.locator('.ig-add-strip').evaluateAll((strips) => strips.map((strip) => strip.getBoundingClientRect().width > 0)),
  ).toEqual([true, true]);
  const chance = host.getByRole('slider', { name: 'Writer’s chance of A' });
  await chance.press('Home');
  for (let i = 0; i < 8; i++) await chance.press('ArrowRight');
  await expect(host.locator('.ig-answer')).toHaveText('0 average drift');
  await expect(host.locator('.ig-add-strip')).toHaveCount(0);
});

test('a small preference chance keeps its precision in the diagram on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
  const host = await figure(page, 'ig-loss');
  await host.getByRole('slider', { name: 'Answer A score' }).press('Home');
  await host.getByRole('slider', { name: 'Answer B score' }).press('End');
  const next = host.getByRole('button', { name: 'Next', exact: true });
  for (let i = 0; i < 4; i++) await next.click();
  await expect(host.locator('.ig-tile b')).toHaveText('0.0024726');
  await expect(host.locator('.ig-growth-current')).toHaveText('−6.002 ← 0.0024726');
  expect(await host.locator('.fig-main').evaluate((main) => main.scrollHeight - main.clientHeight)).toBeLessThanOrEqual(1);
});
