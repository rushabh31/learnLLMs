import { expect, test, type Page } from '@playwright/test';
import { toPaperSteps } from '../../src/content/steps';
import { course, open, press, walk } from './walk';

const paper = 'vision-transformer';

async function figure(page: Page, id: string) {
  await open(page, paper);
  const step = await page.locator(`.view.on .step:has([data-fig="vit-${id}"])`).getAttribute('data-step');
  await open(page, `${paper}/${step}`);
  const host = page.locator(`.step.on [data-fig="vit-${id}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  await expect(host).toBeVisible();
  return host;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('llm-depth')) localStorage.setItem('llm-depth', '1');
  });
});

test('the storyboard has five beats, one control row and ends on the answer', async ({ page }) => {
  const host = await figure(page, 'reader');
  const stage = host.locator('.story-stage');
  const title = host.locator('.story-title');
  const next = host.getByRole('button', { name: 'Next', exact: true });
  await expect(host.getByRole('button', { name: 'Back', exact: true })).toBeDisabled();
  await expect(host.getByRole('slider')).toHaveCount(0);
  await expect(host.locator('button')).toHaveCount(2);
  const titles = ['Cut the picture', 'Square to list', 'Say where it was', 'Add a summary token', 'Read the answer'];
  const captions = new Set<string>();
  for (const [i, name] of titles.entries()) {
    if (i) await next.click();
    await expect(title).toHaveText(`${i + 1} of 5 · ${name}`);
    captions.add(await host.locator('.fig-say').innerText());
  }
  expect(captions.size).toBe(5);
  await expect(stage.getByText('cat', { exact: true })).toBeVisible();
  await host.getByRole('button', { name: 'Start again' }).click();
  await expect(title).toHaveText('1 of 5 · Cut the picture');
});

test('the deeper depths name the parts and add the shapes under the same drawing', async ({ page }) => {
  const host = await figure(page, 'reader');
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.locator('.vit-line')).toBeHidden();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.locator('.story-title')).toContainText('2 of 5');
  await expect(host.locator('.fig-say')).toContainText('patch embedding');
  await expect(host.locator('.vit-line')).toBeVisible();
});

test('cutting the same cat changes both the patches and the comparisons', async ({ page }) => {
  const host = await figure(page, 'grid');
  for (const [cut, patches, comparisons] of [
    ['Coarse', '49 patches', '2,401 comparisons'],
    ['Fine', '784 patches', '614,656 comparisons'],
    ['Middle', '196 patches', '38,416 comparisons'],
  ]) {
    await host.getByRole('button', { name: cut }).click();
    await expect(host.locator('.vit-counts')).toContainText(patches);
    await expect(host.locator('.vit-counts')).toContainText(comparisons);
  }
  await expect(host.getByText('+ 1 summary token')).toBeHidden();
});

test('the result is two labelled bars on an axis that says where it starts', async ({ page }) => {
  const host = await figure(page, 'transfer');
  await expect(host.locator('.vit-track')).toHaveCount(2);
  await expect(host.getByText('Learned from 14 million pictures')).toBeVisible();
  await expect(host.getByText('Learned from 300 million pictures')).toBeVisible();
  await expect(host.getByText('85.30% of test photos named correctly')).toBeVisible();
  await expect(host.getByText('87.76% of test photos named correctly')).toBeVisible();
  await expect(host.getByText('from 80%')).toBeVisible();
  await expect(host.getByText('ViT-L/16')).toHaveCount(2);
  for (const model of await host.getByText('ViT-L/16').all()) await expect(model).toBeHidden();
});

test('the Idea path is short and free of the deeper words', async ({ page }) => {
  const loaded = course.papers.find((p) => p.id === paper)!;
  expect(toPaperSteps(loaded).filter((step) => !step.optional).length).toBeLessThanOrEqual(11);
  let seen = '';
  await walk(page, paper, async () => {
    const step = page.locator('.view.on .step.on');
    if ((await step.getAttribute('data-optional')) === null) seen += '\n' + (await step.innerText());
  });
  expect(seen).toContain('A square becomes a token');
  expect(seen).not.toMatch(/class row|projection|Illustration credits/i);
});

for (const [width, height] of [
  [390, 664],
  [678, 466],
]) {
  test(`no beat scrolls at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const host = await figure(page, 'reader');
    for (let i = 0; i < 5; i++) {
      const over = await host.evaluate((el) =>
        [document.scrollingElement!, el, ...el.querySelectorAll<HTMLElement>('.fig-main, .fig-body, .story-stage')].map((e) =>
          Math.max(e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth),
        ),
      );
      expect(Math.max(...over), `beat ${i + 1}`).toBeLessThanOrEqual(3);
      const nav = await host.locator('.story-nav').boundingBox();
      expect(nav!.y + nav!.height).toBeLessThanOrEqual(height);
      if (i < 4) await host.getByRole('button', { name: 'Next', exact: true }).click();
    }
  });
}

test('brightening one pixel changes both signed outputs', async ({ page }) => {
  const host = await figure(page, 'projection');
  await expect(host.getByText('Output [0, 2]')).toBeVisible();
  await host.getByRole('slider', { name: 'Brightness' }).press('End');
  await expect(host.getByText('Output [1, 1]')).toBeVisible();
});

test('RGB projection keeps a fixed output width when patch width changes', async ({ page }) => {
  const host = await figure(page, 'shape');
  await expect(host.getByText('768 → 768 values')).toBeVisible();
  await host.getByRole('button', { name: '8 px' }).click();
  await expect(host.getByText('192 → 768 values')).toBeVisible();
  await page.locator('.view.on .pg-depth').click();
  await page.locator('#depth [data-depth="3"]').click();
  await expect(host.getByText('Encoder: (784 + 1) × 768 = 785 × 768')).toBeVisible();
});

test('RGB drawing uses equal lengths for equal counts and keeps three planes visible', async ({ page }) => {
  const host = await figure(page, 'shape');
  const patch = host.locator('rect[aria-label="RGB patch"]');
  const input = host.locator('rect[aria-label="Input row"]');
  const output = host.locator('rect[aria-label="Output row"]');
  await expect(patch).toHaveCSS('stroke-width', '1.5px');
  await expect(input).toBeVisible();
  await expect(output).toHaveAttribute('width', (await input.getAttribute('width')) ?? '');
  for (const depth of [2, 3]) {
    await page.locator('.view.on .pg-depth').click();
    await page.locator(`#depth [data-depth="${depth}"]`).click();
    if (depth === 3) await expect(input).toBeHidden();
    for (const colour of ['Red', 'Green', 'Blue']) {
      const plane = host.locator(`rect[aria-label="${colour} plane"]`);
      await expect(plane).toBeVisible();
      await expect(plane).toHaveCSS('stroke-width', '1.5px');
    }
  }
});
