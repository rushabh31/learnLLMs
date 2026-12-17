import { expect, test, type Locator, type Page } from '@playwright/test';
import { open, press, settle } from './walk';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('llm-depth', '1')));

/** Open the step that holds a figure and turn to the figure's own face. */
async function figure(page: Page, name: string): Promise<Locator> {
  await open(page, 'lora');
  const step = await page.locator(`.view.on .step:has([data-fig="${name}"])`).getAttribute('data-step');
  await open(page, `lora/${step}`);
  const fig = page.locator(`.step.on [data-fig="${name}"]`);
  if (!(await fig.isVisible())) await press(page, 'next');
  return fig;
}

const depth = async (page: Page, level: 1 | 2 | 3): Promise<void> => {
  await page.locator('.view.on .pg-depth').click();
  await page.locator(`#depth [data-depth="${level}"]`).click();
};

test('the storyboard is five beats and two buttons at Idea', async ({ page }) => {
  const fig = await figure(page, 'lora-path');
  await expect(fig.locator('input[type=range], .seg').filter({ visible: true })).toHaveCount(0);
  await expect(fig.getByRole('button', { name: 'Back', exact: true })).toBeDisabled();
  await expect(fig.getByRole('button', { name: /Play|Restart/ })).toHaveCount(0);
  const captions = new Set<string>();
  for (let beat = 1; beat <= 5; beat++) {
    await expect(fig.locator('.story-title')).toContainText(`${beat} of 5`);
    captions.add(await fig.locator('.fig-say').innerText());
    if (beat < 5) await fig.getByRole('button', { name: 'Next', exact: true }).click();
    if (beat === 3) await expect(fig.locator('.story-stage')).toContainText('deck');
  }
  expect(captions.size).toBe(5);
  await expect(fig.locator('.story-stage')).toContainText('mat');
  await fig.getByRole('button', { name: 'Start again' }).click();
  await expect(fig.locator('.story-title')).toContainText('1 of 5');
});

test('Closer adds the plug-in switch and In full the sums of the beat', async ({ page }) => {
  const fig = await figure(page, 'lora-path');
  await depth(page, 2);
  // the switch and the beat always agree
  const pick = (name: string): Promise<void> => fig.getByRole('button', { name, exact: true }).click();
  await expect(fig.getByText('[2, 1] stays [2, 1]', { exact: true })).toBeVisible();
  await pick('On');
  await expect(fig.locator('.story-title')).toContainText('4 of 5');
  await expect(fig.getByText('[2, 1] becomes [4, 0]', { exact: true })).toBeVisible();
  await pick('Folded in');
  await expect(fig.getByText('[2, 1] becomes [4, 0], with one table', { exact: true })).toBeVisible();
  await pick('Off');
  await expect(fig.locator('.story-title')).toContainText('5 of 5');
  await expect(fig.getByText('[2, 1] stays [2, 1]', { exact: true })).toBeVisible();
  await depth(page, 3);
  await pick('On');
  await expect(fig.getByText('[2, 1] + [2, −1] = [4, 0]', { exact: true })).toBeVisible();
  await pick('Folded in');
  await expect(fig.getByText('(W + B · A) · [2, 1] = [4, 0]', { exact: true })).toBeVisible();
  await pick('Back');
  await expect(fig.getByText('[2, 1] + [0, 0] = [2, 1]', { exact: true })).toBeVisible();
  await expect(fig.getByRole('button', { name: 'On', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await depth(page, 1);
  await expect(fig.locator('.seg').filter({ visible: true })).toHaveCount(0);
});

test('a plug-in trains on the course model and leaves it as it was', async ({ page }) => {
  const fig = await figure(page, 'lora-ship');
  await expect(fig.locator('.live')).toHaveText('Real model');
  const mat = fig.locator('.bar-row', { hasText: 'mat' });
  await expect(mat).toContainText('%');
  const before = await mat.innerText();
  await fig.getByRole('button', { name: 'Train the plug-in' }).click();
  await expect(fig.getByRole('button', { name: 'Plug-in in' })).toBeVisible({ timeout: 30_000 });
  await settle(page);
  await expect(fig.locator('.fig-say')).toContainText('trained numbers');
  await fig.getByRole('button', { name: 'Plug-in out' }).click();
  await expect(fig.locator('.fig-say')).toContainText('exactly as before');
  await expect.poll(() => mat.innerText()).toBe(before);
});

test('thicker strips hold more numbers, until they hold more than the table', async ({ page }) => {
  const fig = await figure(page, 'lora-rank');
  const thickness = fig.getByRole('slider', { name: 'Thickness (rank)' });
  await expect(fig.locator('svg')).toContainText('512 numbers');
  await thickness.press('End');
  await expect(fig.locator('svg')).toContainText('8,192 numbers');
  await expect(fig.locator('.fig-say')).toContainText('more numbers than the table itself');
  await thickness.press('Home');
  await expect(fig.locator('svg')).toContainText('128 numbers');
});

test('the results show both sizes, and the second test from Closer on', async ({ page }) => {
  const fig = await figure(page, 'lora-results');
  await expect(fig.getByText('4.7 million', { exact: true })).toBeVisible();
  await expect(fig.getByText('175 billion', { exact: true })).toBeVisible();
  await expect(fig.getByRole('button', { name: 'Sentence pairs' })).toBeHidden();
  await depth(page, 2);
  await fig.getByRole('button', { name: 'Sentence pairs' }).click();
  await expect(fig.locator('.fig-say')).toContainText('MNLI');
  await depth(page, 1);
  await expect(fig.getByText('Score on database queries')).toBeVisible();
});

test('folding the plug-in in gives the same output, and the choice survives a depth change', async ({ page }) => {
  const fig = await figure(page, 'lora-merge');
  await fig.getByRole('button', { name: 'Output 2' }).click();
  await expect(fig.locator('.lora-fold p')).toHaveText('1 + (−1) = 0');
  await fig.getByRole('button', { name: 'Folded in' }).click();
  await depth(page, 3);
  await expect(fig.getByRole('button', { name: 'Folded in' })).toHaveAttribute('aria-pressed', 'true');
  await expect(fig.locator('.lora-fold p')).toHaveText('(−1) × 2 + 2 × 1 = 0');
});

test('Idea is at most 12 steps and credits are not a screen', async ({ page }) => {
  await open(page, 'lora');
  const main = page.locator('#lora .step:not([data-optional])');
  expect(await main.locator(':scope:has([data-fig])').count()).toBe(4);
  expect(await main.count()).toBeLessThanOrEqual(12);
  await expect(page.locator('#lora').getByRole('heading', { name: 'Illustration credits' })).toHaveCount(0);
});

for (const [width, height] of [
  [390, 664],
  [678, 466],
] as const)
  test(`nothing scrolls on the storyboard or the experiment at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const overflow = (): Promise<number> =>
      page.locator('#lora .stage').evaluate((el) => Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth));
    let fig = await figure(page, 'lora-path');
    for (let beat = 1; beat <= 5; beat++) {
      expect(await overflow(), `beat ${beat}`).toBeLessThanOrEqual(1);
      if (beat < 5) await fig.getByRole('button', { name: 'Next', exact: true }).click();
    }
    fig = await figure(page, 'lora-ship');
    expect(await overflow(), 'before training').toBeLessThanOrEqual(1);
    await fig.getByRole('button', { name: 'Train the plug-in' }).click();
    await expect(fig.getByRole('button', { name: 'Plug-in in' })).toBeVisible({ timeout: 30_000 });
    expect(await overflow(), 'trained').toBeLessThanOrEqual(1);
  });
