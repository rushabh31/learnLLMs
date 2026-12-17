import { expect, test, type Locator, type Page } from '@playwright/test';
import { open, press } from './walk';

/** Open the paper on the figure face of the step that holds `name`. */
async function figure(page: Page, name: string): Promise<Locator> {
  const step = await page.locator(`.view.on .step:has([data-fig="${name}"])`).getAttribute('data-step');
  await open(page, `adam/${step}`);
  const host = page.locator(`.step.on [data-fig="${name}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  await expect(host).toBeVisible();
  return host;
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, 'adam');
});

test('the storyboard shows a full step shrink when the slopes flip', async ({ page }) => {
  const host = await figure(page, 'adam-agree');
  const title = host.locator('.story-title');
  const drawing = host.locator('.story-stage svg');
  const back = host.getByRole('button', { name: 'Back', exact: true });
  const next = host.getByRole('button', { name: 'Next', exact: true });
  await expect(title).toContainText('1 of 4');
  await expect(back).toBeDisabled();
  await expect(drawing).toContainText('a full step');
  await next.click();
  await expect(title).toContainText('2 of 4');
  await expect(drawing).toContainText('about a twentieth of a step');
  await expect(drawing).not.toContainText('a full step');
  await next.click();
  await expect(drawing).toContainText('a full step');
  await next.click();
  await expect(title).toContainText('4 of 4');
  await expect(drawing).toContainText('Slopes agree');
  await expect(drawing).toContainText('Slopes flip');
  await host.getByRole('button', { name: 'Start again' }).click();
  await expect(title).toContainText('1 of 4');
});

test('the race draws both runs and words the result for each step size', async ({ page }) => {
  test.setTimeout(120_000);
  const host = await figure(page, 'adam-race');
  const say = host.locator('.fig-say');
  await host.getByRole('button', { name: 'Train both' }).click();
  await expect(host.getByRole('button', { name: 'Train again' })).toBeEnabled({ timeout: 50_000 });
  await expect(host.locator('.adam-run')).toHaveCount(2);
  await expect(host.locator('.adam-name')).toHaveCount(2);
  await expect(say).toContainText(/plain steps are at \d+\.\d\d and Adam is at \d+\.\d\d/);
  // the longest caption is the trained one, which the shared fit test never reaches
  expect(await host.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(3);
  const sensible = await say.innerText();
  // the run at 0.2 is unstable, so only that it gets its own verdict is checked here
  await host.getByRole('button', { name: '0.2', exact: true }).click();
  await host.getByRole('button', { name: 'Train both' }).click();
  await expect(host.getByRole('button', { name: 'Train again' })).toBeEnabled({ timeout: 50_000 });
  await expect(say).not.toHaveText(sensible);
  await expect(say).toContainText(/step size/);
});

test('the stepper sits in The maths, in full, and walks a negative slope by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const host = await figure(page, 'adam-step');
  await expect(page.locator('.view.on .step.on')).toHaveAttribute('data-optional', '');
  await expect(page.locator('.view.on .step.on .opt')).toContainText('The maths, in full');
  await host.getByRole('button', { name: '-2', exact: true }).click();
  const next = host.getByRole('button', { name: 'Next', exact: true });
  await next.focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press('Enter');
  await expect(next).toBeDisabled();
  await expect(host.getByRole('button', { name: 'Restart', exact: true })).toBeFocused();
  await expect(host.locator('.fig-say')).toContainText('right to about 5.1');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.locator('.adam-guide')).toContainText('Step 13 of 13');
  await expect(host.locator('.adam-notation')).toBeVisible();
});

test('the average that starts at nothing catches up as slopes arrive', async ({ page }) => {
  const host = await figure(page, 'adam-empty');
  await expect(host.locator('.fig-say')).toContainText('here 10%');
  await host.getByRole('slider', { name: 'How many slopes so far' }).press('End');
  await expect(host.locator('.fig-say')).toContainText('here 41%');
});

test('the Idea path is at most 12 steps and has no credits screen', async ({ page }) => {
  expect(await page.locator('.view.on .step:not([data-optional])').count()).toBeLessThanOrEqual(12);
  await expect(page.getByRole('heading', { name: 'Illustration credits' })).toHaveCount(0);
  await expect(page.locator('.view.on')).toContainText('Illustrations.');
});

for (const [width, height] of [
  [390, 664],
  [678, 466],
]) {
  test(`nothing scrolls on either main figure at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const name of ['adam-agree', 'adam-race']) {
      const host = await figure(page, name);
      const spare = await host.evaluate((el) =>
        Math.max(
          document.scrollingElement!.scrollHeight - innerHeight,
          document.scrollingElement!.scrollWidth - innerWidth,
          el.scrollHeight - el.clientHeight - 3,
          el.scrollWidth - el.clientWidth - 3,
        ),
      );
      expect(spare, name).toBeLessThanOrEqual(0);
    }
  });
}
