import { expect, test, type Page } from '@playwright/test';
import { open } from './walk';

// Safari 27.1 small and large viewport heights, plus the reported window and intermediate widths.
// https://webkit.org/blog/18486/
const sizes = [
  [375, 595],
  [379, 595],
  [382, 580],
  [382, 618],
  [594, 368],
  [594, 406],
  [669, 867],
  [669, 902],
  [720, 560],
  [760, 640],
  [890, 626],
  [951, 585],
  [951, 620],
  [375, 595],
] as const;

async function resize(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
}

test.use({ reducedMotion: 'reduce', colorScheme: 'dark' });
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 595 });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
});

for (const [id, panel, content] of [
  ['home', '.demo', '.demo-summary strong'],
  ['papers', '.shelf', '.shelf-page:visible a'],
] as const) {
  test(`${id} keeps balanced margins and a populated second column after unfolding`, async ({ page }) => {
    await open(page, id);
    await page.evaluate(() => document.fonts.ready);
    const stage = page.locator('.view.on .stage');
    const result = stage.locator(content).first();
    for (const [width, height] of sizes) {
      const size = `${width}×${height}`;
      await resize(page, width, height);
      const layout = await stage.evaluate((el, selector) => {
        const left = el.querySelector('.step-text')!.getBoundingClientRect();
        const right = el.querySelector(selector)!.getBoundingClientRect();
        const brand = document.querySelector('.brand')!.getBoundingClientRect();
        const tabs = document.querySelector('.tabs')!.getBoundingClientRect();
        return {
          brandGap: tabs.left - brand.right,
          margin: left.left,
          imbalance: Math.abs(left.left - (innerWidth - right.right)),
          rowGap: right.top - left.bottom,
          columnGap: right.left - left.right,
          smallerColumn: Math.min(left.width, right.width) / innerWidth,
          overflow: el.scrollWidth - el.clientWidth,
        };
      }, panel);
      expect(layout.brandGap, size).toBeGreaterThanOrEqual(8);
      expect(layout.overflow, size).toBeLessThanOrEqual(1);
      expect(layout.imbalance, size).toBeLessThanOrEqual(1);
      if (id === 'home') {
        expect(layout.margin, size).toBeGreaterThanOrEqual(20);
        const controls = stage.locator('.demo .swap, .demo .pg-depth');
        await expect(controls, size).toHaveCount(3);
        const targets = await controls.evaluateAll((all) =>
          all.map((el) => Math.min(el.getBoundingClientRect().height, el.getBoundingClientRect().width)),
        );
        expect(Math.min(...targets), size).toBeGreaterThanOrEqual(44);
      }
      const split = width >= 720 || (id === 'home' && width === 594);
      if (split) {
        expect(layout.columnGap, size).toBeGreaterThanOrEqual(16);
        expect(layout.smallerColumn, size).toBeGreaterThanOrEqual(0.35);
      } else {
        expect(layout.rowGap, size).toBeGreaterThanOrEqual(12);
      }
      await expect(result, size).toHaveText(/\S/);
      if (!split) await result.scrollIntoViewIfNeeded();
      await expect(result, size).toBeInViewport({ ratio: 1 });
      if (split) expect((await result.boundingBox())!.x, size).toBeGreaterThan(width / 2);
      if (id === 'home' && width === 720) {
        await stage.getByRole('button', { name: 'Change the word cat' }).click();
        await expect(stage.getByRole('button', { name: 'Change the word dog' })).toBeFocused();
      }
    }
    if (id === 'home') await expect(stage.getByRole('button', { name: 'Change the word dog' })).toBeVisible();
  });
}

test('unfolding from the lesson text shows an interactive diagram beside it', async ({ page }) => {
  await open(page, 'guess');
  const step = page.locator('.step.on');
  const count = step.locator('.concept-count');
  for (const [width, height] of [
    [890, 626],
    [951, 585],
    [951, 620],
  ]) {
    await resize(page, width, height);
    const heading = step.locator('h1');
    const next = step.getByRole('button', { name: 'Next frame' });
    await expect(heading).toBeInViewport();
    await expect(next).toBeInViewport({ ratio: 1 });
    const title = (await heading.boundingBox())!;
    expect((await next.boundingBox())!.x).toBeGreaterThan(title.x + title.width);
    if (width === 890) await next.click();
    await expect(count).toHaveText('2 of 2');
  }
});
