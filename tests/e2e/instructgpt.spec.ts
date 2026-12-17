import { expect, test, type Locator, type Page } from '@playwright/test';
import { open, press } from './walk';

async function reading(page: Page, depth: 1 | 2 | 3): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((d) => localStorage.setItem('llm-depth', d), String(depth));
}

async function figure(page: Page, id: string): Promise<Locator> {
  await open(page, 'instructgpt');
  const step = await page.locator(`.view.on .step:has([data-fig="${id}"])`).getAttribute('data-step');
  await open(page, `instructgpt/${step}`);
  const host = page.locator(`.step.on [data-fig="${id}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  return host;
}

const beat = async (host: Locator, n: number): Promise<void> => {
  for (let i = 1; i < n; i++) await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.locator('.story-title')).toContainText(`${n} of 5`);
};

test('the Idea path is short, keeps the arithmetic off it and has no credits screen', async ({ page }) => {
  await reading(page, 1);
  await open(page, 'instructgpt');
  const main = page.locator('#instructgpt .step:not([data-optional])');
  expect(await main.count()).toBeLessThanOrEqual(13);
  await expect(main.locator('[data-fig="ig-loss"]')).toHaveCount(0);
  await expect(main.locator('[data-fig="ig-drift"]')).toHaveCount(0);
  await expect(page.locator('#instructgpt').getByRole('heading', { name: 'Illustration credits' })).toHaveCount(0);
});

test('the storyboard goes from a rambling reply to one that does as asked', async ({ page }) => {
  await reading(page, 1);
  const host = await figure(page, 'ig-route');
  const next = host.getByRole('button', { name: 'Next', exact: true });
  const say = host.locator('.fig-say');
  await expect(host.getByRole('button', { name: 'Back' })).toBeDisabled();
  await expect(host.locator('.ig-beat')).toContainText('9 words');
  const captions = [await say.innerText()];
  for (let n = 2; n <= 5; n++) {
    await next.click();
    await expect(host.locator('.story-title')).toContainText(`${n} of 5`);
    captions.push(await say.innerText());
  }
  expect(new Set(captions).size).toBe(5);
  await expect(host.locator('.ig-duo .ig-card')).toHaveCount(2);
  await expect(host.locator('.ig-duo .ig-card').last()).toContainText('Soft, still, dreaming.');
  await expect(host.locator('.ig-duo .ig-card').last()).toContainText('3 words');
  const [before, after] = await host
    .locator('.ig-duo .ig-mark i')
    .evaluateAll((bars) => bars.map((bar) => bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width));
  expect(after).toBeGreaterThan(before * 2);
  await host.getByRole('button', { name: 'Start again' }).click();
  await expect(host.locator('.story-title')).toContainText('1 of 5');
});

test('changing the order is offered at Closer and the marks follow it', async ({ page }) => {
  await reading(page, 1);
  const host = await figure(page, 'ig-route');
  await beat(host, 3);
  await expect(host.getByRole('button', { name: 'Swap first two' })).toBeHidden();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="2"]').click();
  const swap = host.getByRole('button', { name: 'Swap first two' });
  await expect(swap).toBeEnabled();
  await expect(host.locator('.ig-ranked').first()).toContainText('Small sleepy cat.');
  await swap.click();
  await expect(host.locator('.ig-ranked').first()).toContainText('The cat sleeps soundly.');
  await expect(host.locator('.fig-say')).toContainText('scorer’s marks follow');
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  const widths = await host
    .locator('.ig-ranked')
    .evaluateAll((cards) => cards.map((card) => [card.querySelector('span')!.textContent, card.querySelector('i')!.style.width]));
  expect(widths).toEqual([
    ['The cat sleeps soundly.', '90%'],
    ['Small sleepy cat.', '56%'],
    ['A cat is asleep on the mat.', '24%'],
  ]);
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(swap).toBeDisabled();
});

test('the scorer counts as more wrong when it has the pair the wrong way round', async ({ page }) => {
  await reading(page, 1);
  const host = await figure(page, 'ig-pair');
  const slider = host.getByRole('slider');
  const wrong = () => host.locator('.ig-wrong i').evaluate((bar) => parseFloat((bar as HTMLElement).style.width));
  await expect(host.locator('.fig-say')).toContainText('cannot tell them apart');
  await slider.press('Home');
  await expect(host.locator('.fig-say')).toContainText('wrong way round');
  const low = await wrong();
  await slider.press('End');
  await expect(host.locator('.fig-say')).toContainText('agrees with the person');
  expect(low).toBeGreaterThan((await wrong()) * 10);
  await expect(host.locator('.fig-say')).not.toContainText('chance');
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="2"]').click();
  await expect(host.locator('.fig-say')).toContainText('95% chance of being better');
  await expect(host.locator('.ig-formula')).toBeHidden();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.locator('.ig-formula')).toContainText('= 0.05');
});

test('the results show both published comparisons', async ({ page }) => {
  await reading(page, 1);
  const host = await figure(page, 'ig-results');
  await expect(host.locator('.ig-split').first()).toContainText('Against plain GPT-3: 85 in 100');
  await expect(host.locator('.ig-split').last()).toContainText('Against GPT-3 shown a few examples first: 71 in 100');
  await expect(host.locator('.fig-say')).not.toContainText('Figure 1');
});

test('the leash is one slider before In full', async ({ page }) => {
  await reading(page, 2);
  const host = await figure(page, 'ig-drift');
  const slider = host.getByRole('slider');
  await expect(slider).toHaveCount(1);
  await expect(host.getByRole('button', { name: 'Next', exact: true })).toBeHidden();
  const far = () =>
    host
      .locator('.ig-leash .ig-mark i')
      .last()
      .evaluate((bar) => parseFloat((bar as HTMLElement).style.width));
  await expect(host.locator('.fig-say')).toContainText('chases marks');
  const loose = await far();
  await slider.press('End');
  await expect(host.locator('.fig-say')).toContainText('keeps it close');
  expect(await far()).toBeLessThan(loose / 3);
});

test('the gap-to-cost stepper is in The maths, in full', async ({ page }) => {
  await reading(page, 3);
  const host = await figure(page, 'ig-loss');
  await expect(page.locator('.view.on .step.on')).toHaveAttribute('data-optional', '');
  await expect(host.locator('.ig-answer')).toHaveText('1 point');
  await host.getByRole('button', { name: 'Both +1' }).click();
  await expect(host.locator('.ig-answer')).toHaveText('1 point');
  const next = host.getByRole('button', { name: 'Next', exact: true });
  for (let i = 1; i < 9; i++) {
    await next.click();
    if (i === 4) await expect(host.locator('.ig-work')).toContainText('Take the natural log');
    if (i === 2 || i === 8) {
      const widths = await host
        .locator('.ig-add-strip')
        .evaluateAll((strips) => strips.map((strip) => strip.getBoundingClientRect().width));
      expect(widths.length).toBe(i === 2 ? 2 : 3);
      expect(widths.every((width) => width > 0)).toBe(true);
    }
  }
  await host.getByRole('button', { name: 'Restart' }).click();
  await host.getByRole('button', { name: 'B wins' }).click();
  await expect(host.locator('.ig-answer')).toHaveText('−1 point');
  for (let i = 0; i < 5; i++) await next.click();
  await expect(host.locator('.ig-answer')).toHaveText('1.313 cost');
});

test('a small preference chance keeps its precision', async ({ page }) => {
  await reading(page, 3);
  const host = await figure(page, 'ig-loss');
  await host.getByRole('slider', { name: 'Answer A score' }).press('Home');
  await host.getByRole('slider', { name: 'Answer B score' }).press('End');
  const next = host.getByRole('button', { name: 'Next', exact: true });
  for (let i = 0; i < 4; i++) await next.click();
  await expect(host.locator('.ig-tile b')).toHaveText('0.0024726');
  await expect(host.locator('.ig-growth-current')).toHaveText('−6.002 ← 0.0024726');
});

test('the objective stepper is kept at In full, and equal chances leave a genuine zero', async ({ page }) => {
  await reading(page, 3);
  const host = await figure(page, 'ig-drift');
  await expect(host.getByRole('button', { name: 'PPO-ptx' })).toBeVisible();
  await expect(host.getByRole('slider', { name: 'Leash' })).toBeHidden();
  const next = host.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await expect(host.locator('.ig-growth-current')).toHaveText(['A: 0.405 ← 1.5', 'B: −0.693 ← 0.5']);
  await next.click();
  await next.click();
  expect(
    await host.locator('.ig-add-strip').evaluateAll((strips) => strips.map((strip) => strip.getBoundingClientRect().width > 0)),
  ).toEqual([true, true]);
  const chance = host.getByRole('slider', { name: 'Chance of A' });
  await chance.press('Home');
  for (let i = 0; i < 8; i++) await chance.press('ArrowRight');
  await expect(host.locator('.ig-answer')).toHaveText('0 average drift');
  await expect(host.locator('.ig-add-strip')).toHaveCount(0);
});

/**
 * How much height the figure on screen has to spare, in pixels; negative when it scrolls. The fit test stops after a
 * few presses of Next, and Linux fonts are taller, so every beat and step is measured here.
 */
const spare = (host: Locator): Promise<number> =>
  host.evaluate((fig) => {
    const main = fig.querySelector('.fig-main')!;
    const over = main.scrollHeight - main.clientHeight;
    if (over > 3) return -over;
    const beat = fig.querySelector('.ig-beat');
    if (beat) return fig.querySelector('.story-stage')!.clientHeight - beat.getBoundingClientRect().height;
    return fig.parentElement!.clientHeight - fig.getBoundingClientRect().height;
  });

for (const [width, height] of [
  [390, 664],
  [678, 466],
  [320, 568],
]) {
  test(`nothing scrolls at ${width}×${height}, on every beat and step and at every depth`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height });
    await reading(page, 1);
    await open(page, 'instructgpt');
    await page.evaluate(() => document.fonts.ready);
    const over = await page.locator('.view.on .step.on .step-text').evaluate((text) => text.scrollHeight - text.clientHeight);
    expect(over, 'first screen').toBeLessThanOrEqual(1);
    for (const depth of [1, 2, 3]) {
      const route = await figure(page, 'ig-route');
      if (depth > 1) {
        await page.locator('.view.on .pg-depth').click();
        await page.locator(`#depth [data-depth="${depth}"]`).click();
      }
      for (let n = 1; n <= 5; n++) {
        await expect(route.locator('.story-title')).toContainText(`${n} of 5`);
        expect(await spare(route), `beat ${n}, depth ${depth}`).toBeGreaterThanOrEqual(8);
        await route.getByRole('button', { name: n < 5 ? 'Next' : 'Start again', exact: true }).click();
      }
      for (const id of ['ig-pair', 'ig-results', 'ig-drift', 'ig-loss']) {
        const host = await figure(page, id);
        // the far left of the slider has the longest caption
        if (id === 'ig-pair') await host.getByRole('slider').press('Home');
        const next = host.getByRole('button', { name: 'Next', exact: true });
        const stepped = id === 'ig-loss' || (id === 'ig-drift' && depth === 3);
        for (let step = 1; ; step++) {
          expect(await spare(host), `${id}, step ${step}, depth ${depth}`).toBeGreaterThanOrEqual(8);
          if (!stepped || (await next.isDisabled())) break;
          await next.click();
        }
      }
    }
  });
}
