import { expect, test } from '@playwright/test';
import { toPaperSteps } from '../../src/content/steps';
import { course, open } from './walk';

for (const paper of course.papers) {
  const mathsStep = toPaperSteps(paper).findIndex((step) => step.optional && step.label === 'The maths, gently') + 1;
  test(`${paper.id} Maths link opens the worked example directly from Idea`, async ({ page }) => {
    await open(page, paper.id);
    const maths = page.locator('.paper .map').getByRole('link', { name: 'Maths', exact: true });
    if (!mathsStep) {
      await expect(maths).toHaveCount(0);
      return;
    }
    await expect(page.locator('html')).toHaveAttribute('data-depth', '1');
    await expect(maths).toHaveAttribute('href', `#${mathsStep}`);
    await maths.focus();
    await page.keyboard.press('Enter');
    const active = page.locator('.paper .step.on');
    await expect(active).toHaveAttribute('data-step', String(mathsStep));
    await expect(active).toHaveAttribute('data-optional', '');
    await expect(active.locator('.opt')).toHaveText('Closer · The maths, gently');
    await expect(page.locator('html')).toHaveAttribute('data-depth', '1');
  });
}
