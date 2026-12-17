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
