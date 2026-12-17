import { expect, test, type Page } from '@playwright/test';
import { open, press } from './walk';

const paper = 'attention-is-all-you-need';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
});

async function figure(page: Page, name: string) {
  await open(page, paper);
  const step = await page.locator(`.view.on .step:has([data-fig="aiayn-${name}"])`).getAttribute('data-step');
  await open(page, `${paper}/${step}`);
  const host = page.locator(`.step.on [data-fig="aiayn-${name}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  await expect(host).toBeVisible();
  return host;
}

async function chooseDepth(page: Page, depth: 1 | 2 | 3): Promise<void> {
  await page.locator('.view.on .pg-depth').click();
  await page.locator(`#depth [data-depth="${depth}"]`).click();
}

test('the Idea path is short and shows the whole machine after the problem and the idea', async ({ page }) => {
  await open(page, paper);
  const main = page.locator('.view.on .step:not([data-optional])');
  expect(await main.count()).toBeLessThanOrEqual(13);
  const figures = await main.locator('[data-fig^="aiayn-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-fig')));
  expect(figures).toEqual(['relay', 'direct', 'order', 'architecture', 'results', 'pairs'].map((name) => `aiayn-${name}`));
  await expect(page.locator('[data-fig="aiayn-stack"]')).toHaveCount(0);
});

test('the relay keeps its chosen path and sentence when the depth changes', async ({ page }) => {
  const relay = await figure(page, 'relay');
  await expect(relay.locator('.relay-route').first()).toHaveCSS('fill', 'none');
  await expect(relay.getByText('relay hand-overs')).toBeHidden();
  await relay.getByRole('button', { name: 'Direct look', exact: true }).press('Enter');
  await expect(relay.locator('.fig-say')).toContainText('from “cat” to the blank');
  await relay.getByRole('button', { name: 'Longer sentence' }).click();
  await chooseDepth(page, 2);
  await expect(relay.getByText('6 relay hand-overs')).toBeVisible();
  await expect(relay.getByText('1 direct look')).toBeVisible();
  await chooseDepth(page, 3);
  await expect(relay.locator('.fig-say')).toContainText('5 words in between + 1 = 6');
  await expect(relay.locator('.tok.sel')).toHaveText('cat');
  const scroll = await relay.locator('.fig-main').evaluate((main) => main.scrollHeight - main.clientHeight);
  expect(scroll).toBeLessThanOrEqual(1);
  await expect(page.locator('.view.on .step[data-level="3"] [data-fig="aiayn-waves"]')).toHaveCount(1);
});

test('each route reaches its destination after drawing', async ({ page }) => {
  const relay = await figure(page, 'relay');
  const route = relay.locator('.relay-route');
  async function isComplete(): Promise<boolean> {
    return route.evaluate(async (el: SVGPathElement) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished));
      const length = el.getTotalLength();
      return [0.25, 0.5, 0.75, 0.95, 0.99].every((part) => el.isPointInStroke(el.getPointAtLength(length * part)));
    });
  }

  expect(await isComplete()).toBe(true);
  for (const name of ['Direct look', 'Longer sentence', 'Relay', 'Shorter sentence', 'Replay']) {
    await relay.getByRole('button', { name, exact: true }).click();
    expect(await isComplete(), name).toBe(true);
    const packet = relay.locator('svg .pub-picked');
    const end = await route.evaluate((el: SVGPathElement) => {
      const { x, y } = el.getPointAtLength(el.getTotalLength());
      return { x, y };
    });
    await expect.poll(async () => Math.abs(Number(await packet.getAttribute('cx')) - end.x)).toBeLessThan(0.001);
    await expect.poll(async () => Math.abs(Number(await packet.getAttribute('cy')) - end.y)).toBeLessThan(0.001);
  }
});

test('the attention equation keeps its selected stage and exposes the worked numbers', async ({ page }) => {
  const eq = await figure(page, 'eq1');
  await eq.getByRole('button', { name: 'Scale', exact: true }).click();
  await expect(eq.locator('.eq-expression')).toContainText('÷ √8');
  await expect(eq.locator('.fig-say')).toContainText('64, so it divides by 8');
  await eq.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(eq.locator('.eq-expression')).toContainText('softmax');
  await eq.getByRole('button', { name: 'Mix', exact: true }).click();
  await expect(eq.getByText('cat hands over')).toBeVisible();
  await chooseDepth(page, 3);
  await expect(eq.locator('.eq-detail')).toContainText('First entry');
  await expect(eq.locator('.eq-expression')).toContainText('blend');
});

test('Idea readers can open each optional section and keep their place when changing depth', async ({ page }) => {
  await open(page, paper);
  const summary = page.locator('.view.on .step[data-kind="take"]');
  const summaryStep = await summary.getAttribute('data-step');
  for (const [title, name] of [
    ['The maths, gently', 'eq1'],
    ['The maths, in full', 'waves'],
    ['Read beyond the paper', 'abstract'],
  ]) {
    await open(page, `${paper}/${summaryStep}`);
    await chooseDepth(page, 1);
    await summary.getByRole('link', { name: new RegExp(title) }).click();
    const active = page.locator('.view.on .step.on');
    await expect(active).toHaveAttribute('data-optional', '');
    const host = active.locator(`[data-fig="aiayn-${name}"]`);
    for (let i = 0; i < 24 && !(await host.isVisible()); i++) await press(page, 'next');
    await expect(host).toBeVisible();
    const address = page.url();
    await chooseDepth(page, 3);
    await expect(host).toBeVisible();
    await chooseDepth(page, 1);
    await expect(host).toBeVisible();
    expect(page.url()).toBe(address);
  }
});

test('the translation check gives a clue for each misconception', async ({ page }) => {
  await open(page, paper);
  const step = page.locator('.view.on .step[data-kind="check"]');
  await open(page, `${paper}/${await step.getAttribute('data-step')}`);
  await step.getByRole('button', { name: 'The new French words', exact: false }).click();
  await expect(step.locator('.cw')).toContainText('before the writer can use the first French word');
  await step.getByRole('button', { name: 'Only adjacent English words', exact: false }).click();
  await expect(step.locator('.cw')).toContainText('connect “a” to “door”');
  await step.getByRole('button', { name: 'All the English words', exact: false }).click();
  await expect(step.locator('.cw')).toContainText('The encoder sees the whole English phrase');
});

test('the translation comparison is two pairs of bars at Idea and gains the log axis at Closer', async ({ page }) => {
  const results = await figure(page, 'results');
  await expect(results.locator('.pub-bars')).toHaveCount(2);
  for (const bars of await results.locator('.pub-bars').all()) await expect(bars).toBeVisible();
  await expect(results.getByText('27.3 points')).toBeVisible();
  await expect(results.getByText('26.36 points')).toBeVisible();
  await expect(results.getByText('about 23 times less')).toBeVisible();
  await expect(results.getByText('Transformer (base model) and ConvS2S Ensemble', { exact: false })).toBeVisible();
  await expect(results.locator('.fig-say')).toContainText('Better score, a fraction of the work.');
  await expect(results.locator('svg.chart')).toBeHidden();
  await expect(results.getByRole('button', { name: 'English → French' })).toBeHidden();
  const [ours, prior] = await results
    .locator('.pub-bars')
    .nth(1)
    .locator('i')
    .evaluateAll((bars) => bars.map((bar) => bar.getBoundingClientRect().width));
  expect(prior / ours).toBeGreaterThan(20);
  expect(prior / ours).toBeLessThan(27);
  await chooseDepth(page, 2);
  await expect(results.locator('svg.chart')).toBeVisible();
  await expect(results.getByText('10¹⁸')).toBeVisible();
  await expect(results.locator('.pub-bars').first()).toBeHidden();
});

test('the translation comparison keeps the French base result and reports its deficit', async ({ page }) => {
  const results = await figure(page, 'results');
  await chooseDepth(page, 2);
  await results.getByRole('button', { name: 'English → French' }).click();
  const base = results.getByRole('button', { name: 'Paper, base' });
  await base.click();
  await expect(results.locator('.fig-say')).toContainText('38.1');
  await expect(results.locator('.fig-say')).toContainText('41.29');
  await chooseDepth(page, 3);
  await expect(base).toHaveAttribute('aria-pressed', 'true');
  await expect(results.locator('.pub-readout')).toContainText('−3.19 BLEU');
  await results.getByRole('button', { name: 'Paper, big' }).click();
  await expect(results.locator('.pub-readout')).toContainText('+0.51 BLEU');
});

test('head counts are measured stops with an eight- and sixteen-head tie', async ({ page }) => {
  await open(page, paper);
  await open(page, `${paper}/${await page.locator('.view.on .step[data-kind="take"]').getAttribute('data-step')}`);
  await page
    .locator('.view.on .step.on')
    .getByRole('link', { name: /Read beyond the paper/ })
    .click();
  const heads = page.locator('.view.on .step.on [data-fig="aiayn-headcount"]');
  for (let i = 0; i < 12 && !(await heads.isVisible()); i++) await press(page, 'next');
  await expect(heads).toBeVisible();
  const slider = heads.getByRole('slider', { name: 'Heads' });
  await expect(slider).toHaveAttribute('aria-valuetext', '8 heads');
  await slider.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', '16 heads');
  await chooseDepth(page, 2);
  await expect(heads.getByRole('img', { name: /8 heads scored 25.8.*16 heads scored 25.8/ })).toBeVisible();
  await slider.press('End');
  await chooseDepth(page, 3);
  await expect(slider).toHaveAttribute('aria-valuetext', '32 heads');
  await expect(heads.getByText('512 ÷ 32 = 16 per head · −0.4 BLEU from best')).toBeVisible();
});

test('wave pairs share the position and fill the corresponding two stamp cells', async ({ page }) => {
  const waves = await figure(page, 'waves');
  const slider = waves.getByRole('slider', { name: 'Place in the sentence' });
  await expect(slider).toHaveValue('3');
  await expect(waves.getByText('○ Sine +0.14')).toBeVisible();
  await expect(waves.getByText('□ Cosine −0.99')).toBeVisible();
  const slow = waves.getByRole('button', { name: 'Slow pair' });
  await slow.click();
  await slider.press('Home');
  await chooseDepth(page, 3);
  await expect(slow).toHaveAttribute('aria-pressed', 'true');
  await expect(slider).toHaveValue('0');
  await expect(waves.locator('.pub-cells .chosen')).toHaveCount(2);
  await expect(waves.locator('.pub-cells i:nth-child(5)')).toHaveClass('chosen');
  await expect(waves.locator('.pub-cells i:nth-child(6)')).toHaveClass('chosen');
  await expect(waves.getByText('○ Sine 0.00')).toBeVisible();
  await expect(waves.getByText('□ Cosine +1.00')).toBeVisible();
});

test('the abstract links both wordings to the same selected mechanism', async ({ page }) => {
  const abstract = await figure(page, 'abstract');
  await abstract.getByRole('button', { name: 'recurrence', exact: true }).click();
  await expect(abstract.getByRole('img', { name: 'One hand-over at a time' })).toBeVisible();
  await abstract.getByRole('button', { name: 'Plain words', exact: true }).click();
  await expect(abstract.getByRole('button', { name: 'handing a note along' })).toHaveAttribute('aria-pressed', 'true');
  await abstract.getByRole('button', { name: 'sliding a small window' }).click();
  await chooseDepth(page, 3);
  await abstract.getByRole('button', { name: 'The paper’s words', exact: true }).click();
  await expect(abstract.getByRole('button', { name: 'convolutions', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(abstract.getByRole('img', { name: 'Local window' })).toBeVisible();
  await expect(abstract.locator('.fig-say')).toContainText('Section 4');
});
