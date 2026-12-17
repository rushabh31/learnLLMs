import { expect, test } from '@playwright/test';
import { course, open } from './walk';

for (const id of ['learn', ...course.papers.map((p) => p.id)]) {
  test(`${id} carries the illustrated comparison into the walkthrough`, async ({ page }) => {
    await open(page, id);
    const first = page.locator('.step:has(.maths-inline)').first();
    const step = await first.getAttribute('data-step');
    await open(page, id + '/' + step);
    const comparison = page.locator('.step.on .maths-inline').first();
    const second = comparison.locator('[data-maths-case-inline="1"]');
    await second.click();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(comparison.locator('[data-maths-result="1"]')).toBeVisible();
    const title = await comparison.locator('.mi-caption strong').innerText();
    const button = comparison.getByRole('button', { name: `Work it out · ${title}`, exact: true });
    await button.click();
    await expect(page.locator('#maths [data-maths-case="1"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
  });
}

test('Idea compares both Transformer keys from the raw match to the mixed message', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const id = 'attention-is-all-you-need';
  await open(page, id);
  const launch = page.locator('.maths-inline [data-maths="0"]');
  const step = await page.locator('.step').filter({ has: launch }).getAttribute('data-step');
  await open(page, id + '/' + step);
  await launch.click();
  const dialog = page.locator('#maths');
  const rows = dialog.locator('.maths-row');
  const next = dialog.locator('[data-maths-action="next"]');
  await expect(dialog.locator('[data-maths-depth="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.locator('.maths-arithmetic')).toBeHidden();

  const match = [2 * 4 - 3, 2 * 4 - 6];
  const scaled = match.map((n) => n / Math.sqrt(2));
  const weights = scaled.map(Math.exp);
  const shares = weights.map((n) => n / (n + 1));
  const stages = [
    { label: 'First match', values: match },
    { label: 'Scaled match', values: scaled },
    { label: 'First weight', values: weights },
    { label: 'First share', values: shares },
    { label: 'Compare cases', values: shares },
  ];
  for (const [i, { label, values }] of stages.entries()) {
    if (i) await next.click();
    await expect(dialog.locator('.maths-compare > .maths-caption strong')).toHaveText(label);
    await expect(rows.locator('strong')).toHaveText(values.map((n) => n.toLocaleString('en', { maximumSignificantDigits: 6 })));
    const widths = await rows.locator('.maths-track i').evaluateAll((bars) => bars.map((bar) => bar.getBoundingClientRect().width));
    expect(widths[0]).toBeGreaterThan(0);
    expect(widths[1] / widths[0]).toBeCloseTo(values[1] / values[0], 3);
    if (i === 0) {
      await dialog.locator('[data-maths-case="1"]').click();
      await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true');
      await expect(dialog.locator('.maths-plain')).toContainText('leaving 2 points');
    }
  }
  await dialog.locator('[data-maths-action="replay"]').click();
  await expect(rows.locator('strong')).toHaveText(['5', '2']);
  await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true');
});
