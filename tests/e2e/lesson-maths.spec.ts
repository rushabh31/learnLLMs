import { expect, test } from '@playwright/test';
import { course, open } from './walk';
import { toSteps } from '../../src/content/steps';

test('a worked example keeps the same operation when the reader changes depth or input', async ({ page }) => {
  await open(page, 'learn');
  const trigger = page.locator('[data-maths="intro"]');
  await trigger.click();
  const dialog = page.locator('#maths');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.maths-plain')).toBeVisible();
  await expect(dialog.locator('.maths-rule')).toBeHidden();
  await dialog.locator('[data-maths-action="next"]').click();
  const progress = await dialog.locator('.maths-progress').innerText();
  await dialog.locator('[data-maths-depth="2"]').click();
  await expect(dialog.locator('.maths-arithmetic')).toBeVisible();
  await dialog.locator('[data-maths-depth="3"]').click();
  await expect(dialog.locator('.maths-rule')).toBeVisible();
  await expect(dialog.locator('.maths-key')).toBeVisible();
  await expect(dialog.locator('.maths-substitution')).toBeVisible();
  await dialog.locator('[data-maths-case="1"]').click();
  await expect(dialog.locator('.maths-progress')).toHaveText(progress);
  await dialog.locator('[data-maths-action="previous"]').click();
  await expect(dialog.locator('.maths-progress')).not.toHaveText(progress);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('a deep link into an advanced equation opens its own explanation', async ({ page }) => {
  const lesson = course.lessons.find((l) => l.id === 'learn')!;
  const steps = toSteps(lesson, course);
  const formulas = steps.flatMap((s, i) => s.text.filter((b) => b.type === 'formula').map(() => i + 1));
  await open(page, 'learn/' + formulas.at(-1));
  const trigger = page.locator('.step.on .maths-inline [data-maths="' + (formulas.length - 1) + '"]');
  await trigger.click();
  await expect(page.locator('#maths .maths-question')).toContainText('remembered slope');
  await page.locator('[data-maths-action="close"]').click();
  await expect(trigger).toBeFocused();
  expect(new URL(page.url()).hash).toBe('#' + formulas.at(-1));
});

test('the next explanation clears the footer on a short phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
  await open(page, 'context');
  await page.locator('[data-maths="intro"]').click();
  await page.locator('[data-maths-action="next"]').click();
  await expect(page.locator('#maths .maths-plain')).toBeInViewport({ ratio: 0.9 });
});
