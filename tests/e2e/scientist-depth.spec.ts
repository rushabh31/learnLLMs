import { expect, test, type Page } from '@playwright/test';
import { open, press } from './walk';

async function showFigure(page: Page, lesson: string, id: string) {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await open(page, lesson);
  const step = await page.locator(`.view.on .step:has([data-fig="${id}"])`).getAttribute('data-step');
  await open(page, `${lesson}/${step}`);
  const figure = page.locator(`.step.on [data-fig="${id}"]`);
  if (!(await figure.isVisible())) await press(page, 'next');
  await expect(figure).toHaveAttribute('data-on', '1');
  return figure;
}

async function depth(page: Page, value: number) {
  await page.locator('.view.on .pg-depth').click();
  await page.locator(`#depth [data-depth="${value}"]`).click();
}

test.use({ reducedMotion: 'reduce' });

test('calibration holds the number of marks and carries its result across depth changes', async ({ page }) => {
  const figure = await showFigure(page, 'calibrate', 'cal-watch');
  const ruler = figure.locator('.cal-marks');
  const mat = figure.locator('.cal-mat b');
  const before = await mat.innerText();
  await expect(ruler.locator('i')).toHaveCount(3);
  await expect(figure.getByText('full ruler loss')).toBeHidden();

  await figure.getByRole('button', { name: 'Calibrated' }).click();
  await expect(figure.getByRole('button', { name: 'Calibrated' })).toHaveAttribute('aria-pressed', 'true');
  await expect(ruler.locator('i')).toHaveCount(3);
  await expect(mat).not.toHaveText(before);
  const after = await mat.innerText();
  await depth(page, 2);
  await expect(figure.getByText('full ruler loss')).toBeVisible();
  await expect(mat).toHaveText(after);
  await depth(page, 3);
  await expect(figure.locator('.fig-say')).toContainText('calibration sentences also appear');
  await expect(mat).toHaveText(after);
});

test('zero noise cannot be rerolled and changing depth preserves the current mosaic', async ({ page }) => {
  const figure = await showFigure(page, 'draw', 'draw-noise');
  const slider = figure.getByRole('slider', { name: 'Noise' });
  const reroll = figure.getByRole('button', { name: 'New noise' });
  await expect(reroll).toBeDisabled();
  await slider.press('End');
  await expect(reroll).toBeEnabled();
  const cells = figure.locator('.dots rect');
  const pixels = () => cells.evaluateAll((els) => els.map((el) => el.getAttribute('fill-opacity')));
  const before = await pixels();
  await reroll.click();
  const after = await pixels();
  expect(after).not.toEqual(before);
  await depth(page, 3);
  await expect(figure.locator('.fig-say')).toContainText('Top-left dot');
  expect(await pixels()).toEqual(after);
});

test('token-weighted slope comparison follows the selected machine count', async ({ page }) => {
  const figure = await showFigure(page, 'parallel', 'par-data');
  await figure.getByRole('button', { name: '8', exact: true }).click();
  await expect(figure.locator('.par-share')).toHaveCount(8);
  await expect(figure.locator('.par-share i')).toHaveCount(24);
  await depth(page, 3);
  await expect(figure.locator('.fig-say')).toContainText('Token weights');
  await expect(figure.locator('.par-share')).toHaveCount(8);
});

test('the edited activation remains inside its diagram across the Add range', async ({ page }) => {
  const figure = await showFigure(page, 'inspect', 'ins-direction');
  await figure.getByRole('button', { name: 'Add', exact: true }).click();
  await depth(page, 3);
  const slider = figure.getByRole('slider', { name: 'How much' });
  const edited = figure.locator('.dot:not(.original)');
  await slider.press('Home');
  const start = await edited.evaluate((dot) => (dot as HTMLElement).style.left);
  await slider.press('End');
  const end = await edited.evaluate((dot) => Number.parseFloat((dot as HTMLElement).style.left));
  expect(end).toBeGreaterThan(Number.parseFloat(start));
  expect(end).toBeLessThan(100);
  await expect(slider).toBeInViewport();
  await expect(figure.locator('.fig-say')).toBeInViewport();
});

test('search attempts keep numbered slots and render the last generated sentences', async ({ page }) => {
  const figure = await showFigure(page, 'search', 'search-best');
  await figure.getByRole('button', { name: '8', exact: true }).click();
  const slots = figure.locator('.search-attempts > span');
  const attempts = figure.locator('.written > li');
  await expect(slots).toHaveCount(8);
  await figure.getByRole('button', { name: 'Write', exact: true }).click();
  await expect(attempts.first()).toBeVisible();
  await expect(slots).toHaveCount(8);
  await figure.getByRole('button', { name: 'Run 100 times', exact: true }).click();
  await expect(figure.getByText('Showing the last of 100 runs.')).toBeVisible();
  await expect(attempts.first()).toBeVisible();
  await expect(slots).toHaveCount(8);
});

test('clearing a custom preference restores the example pair and a fresh run', async ({ page }) => {
  const make = await showFigure(page, 'pairs', 'pair-make');
  await make.locator('.six button').nth(2).click();
  await make.locator('.six button').nth(4).click();
  const target = await page.locator('.view.on .step:has([data-fig="pair-dpo"])').getAttribute('data-step');
  const current = await make.locator('xpath=ancestor::*[@data-step]').getAttribute('data-step');
  await open(page, `pairs/${target}`);
  const train = page.locator('.step.on [data-fig="pair-dpo"]');
  if (!(await train.isVisible())) await press(page, 'next');
  await expect(train.locator('.pair-line')).toContainText('Your pair');
  await train.getByRole('button', { name: 'Nudge 10 times' }).click();
  await open(page, `pairs/${current}`);
  if (!(await make.isVisible())) await press(page, 'next');
  await make.getByRole('button', { name: 'Clear selection' }).click();
  await open(page, `pairs/${target}`);
  if (!(await train.isVisible())) await press(page, 'next');
  await expect(train.locator('.pair-line')).toContainText('Example pair: prefer sofa over mat');
  await expect(train.locator('.fig-say')).toContainText('0 nudges');
});
