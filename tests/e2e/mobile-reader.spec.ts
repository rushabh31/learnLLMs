import { expect, test, type Locator } from '@playwright/test';
import { open, press } from './walk';

// Scroll only surfaces a reader can use. scrollIntoView() can also move overflow:hidden boxes.
async function reach(target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  const inside = await target.evaluate((item) => {
    for (let parent = item.parentElement; parent; parent = parent.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(parent).overflowY)) continue;
      const box = item.getBoundingClientRect();
      const pane = parent.getBoundingClientRect();
      parent.scrollTop += (box.top + box.bottom - pane.top - pane.bottom) / 2;
    }
    const b = item.getBoundingClientRect();
    return [0.1, 0.5, 0.9].every((fraction) => item.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height * fraction)));
  });
  expect(inside, `${target} is unobstructed`).toBe(true);
  await expect(target).toBeInViewport({ ratio: 1 });
}

for (const { width, height, insets } of [
  { width: 678, height: 370, insets: { left: 36, right: 36, bottom: 20 } },
  { width: 380, height: 538, insets: { top: 20, bottom: 20 } },
]) {
  test.describe(`short mobile reader at ${width}×${height}`, () => {
    test.use({ reducedMotion: 'reduce' });
    test.beforeEach(async ({ page, browserName }) => {
      await page.setViewportSize({ width, height });
      if (browserName === 'chromium') {
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
      }
      await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
    });

    test('the last paper and the heading are reachable on each shelf', async ({ page }) => {
      await open(page, 'papers');
      const shelf = page.getByRole('group', { name: 'Paper list pages' });
      for (const label of await shelf.locator('label').all()) {
        await reach(label);
        await label.click();
        await reach(shelf.locator('.shelf-page:visible [data-b]').last());
        await reach(page.locator('#papers h1'));
      }
    });

    test('Contents, About and depth controls stay reachable', async ({ page }) => {
      await open(page, 'home');
      await page.getByRole('button', { name: 'About' }).click();
      const close = page.locator('#about').getByRole('button', { name: 'Close' });
      await reach(close);
      await close.click();
      await page.getByRole('button', { name: 'Contents' }).click();
      const contents = page.getByRole('dialog', { name: 'Contents' });
      for (const tab of await contents.getByRole('tab').all()) {
        await tab.click();
        await reach(contents.getByRole('link').last());
      }
      await contents.locator('.toc-close').click();
      await expect(page.locator('#menu-btn')).toBeFocused();
      await page.locator('.pg-depth').click();
      await reach(page.locator('#depth .depth-note'));
      await page.locator('#depth [data-depth="1"]').click();
      await expect(page.locator('.pg-depth')).toHaveAccessibleName('Depth: Idea');
    });

    test('the final lesson equation and Transformer explanation clear the pager', async ({ page }) => {
      await open(page, 'guess');
      const demo = page.getByRole('figure', { name: 'How it works · Illustration' });
      if (!(await demo.isVisible())) await press(page, 'next');
      for (let i = 0; i < 2; i++) await demo.getByRole('button', { name: 'Next frame' }).click();
      await reach(demo.locator('.concept-equation'));
      await reach(page.locator('.pg-next'));

      await open(page, 'attention-is-all-you-need/3');
      const figure = page.locator('[data-fig="aiayn-architecture"]');
      await figure.getByRole('combobox', { name: 'Translation stage' }).selectOption('9');
      for (let i = 0; i < 3; i++) await figure.getByRole('button', { name: 'Write next' }).click();
      await reach(figure.getByText('The fourth choice was stop.', { exact: false }));
      await reach(page.locator('.pg-next'));
      await figure.getByRole('button', { name: 'Replay translation' }).click();
      await expect(figure.getByRole('combobox')).toHaveValue('0');
    });
  });
}
