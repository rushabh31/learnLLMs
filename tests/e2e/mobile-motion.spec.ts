import { expect, test } from '@playwright/test';
import { open, press } from './walk';

test('narrow figures keep their controls and moving pieces within their tracks', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 380, height: 538 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
  for (const [id, figure, action, track] of [
    ['reason', 'rl', 'Run 8 attempts', '.row'],
    ['bpe', 'bpe-case', 'Next', '.bpe-rungs'],
    ['attention-is-all-you-need', 'aiayn-order', 'Shuffle', '.tok'],
  ]) {
    await open(page, id);
    const target = page.locator(`[data-fig="${figure}"]`);
    const step = await target.locator('xpath=ancestor::*[@data-step]').getAttribute('data-step');
    await open(page, `${id}/${step}`);
    if (!(await target.isVisible())) await press(page, 'next');
    await page.evaluate(() => document.fonts.ready);
    const button = target.getByRole('button', { name: action, exact: true });
    const overflow = await button.evaluate(async (el, selector) => {
      const host = el.closest('[data-fig]')!;
      if (!(el instanceof HTMLButtonElement)) throw new Error('Expected a figure button');
      el.click();
      // Check the first frames, while the pieces are still in motion.
      let widest = 0;
      for (let frame = 0; frame < 6; frame++) {
        await new Promise(requestAnimationFrame);
        for (const box of host.querySelectorAll('.fig-main, .toks, ' + selector))
          widest = Math.max(widest, box.scrollWidth - box.clientWidth);
      }
      return widest;
    }, track);
    expect(overflow, figure).toBeLessThanOrEqual(1);
  }
});

test('home stays within the screen from the first frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('llm-depth', '3');
    document.addEventListener('DOMContentLoaded', () => {
      const stage = document.querySelector('#home .stage')!;
      let overflow = 0;
      let frames = 0;
      const measure = (): void => {
        overflow = Math.max(overflow, stage.scrollWidth - stage.clientWidth);
        if (++frames < 8) requestAnimationFrame(measure);
        else stage.setAttribute('data-initial-overflow', String(overflow));
      };
      requestAnimationFrame(measure);
    });
  });
  for (const [width, height] of [
    [382, 541],
    [320, 480],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#home .stage'), `${width}px`).toHaveAttribute('data-initial-overflow', '0');
  }
});
