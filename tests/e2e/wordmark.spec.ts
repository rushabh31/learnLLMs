import { expect, test } from '@playwright/test';

test('the wordmark rises once after the depth choice without moving the link or blank', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const welcome = page.locator('#depth-welcome');
  await expect(welcome).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const brand = page.getByRole('link', { name: 'decodeLLMs, start page' });
  const motion = await brand.evaluate((link) => {
    const animations = () => link.getAnimations({ subtree: true });
    const before = animations().length;
    document.querySelector<HTMLButtonElement>('#depth-welcome button')!.click();
    const rises = animations();
    const sample = (time: number) => {
      for (const rise of rises) {
        rise.pause();
        rise.currentTime = time;
      }
      return {
        top: link.querySelector('span span')!.getBoundingClientRect().top,
        box: link.getBoundingClientRect().toJSON(),
        blank: link.querySelector('.caret')!.getBoundingClientRect().toJSON(),
      };
    };
    return {
      before,
      beats: rises.map((a) => a.effect!.getTiming().delay),
      once: rises.every((a) => a.effect!.getTiming().iterations === 1),
      start: sample(0),
      dip: sample(50),
      hold: sample(1100),
      overflow: rises.map((rise) => {
        sample((rise.effect!.getTiming().delay ?? 0) + 50);
        const containers = [link, ...link.querySelectorAll('span, em')];
        return containers.filter((box) => box.scrollHeight > box.clientHeight).map((box) => box.textContent);
      }),
    };
  });
  expect(motion.before).toBe(0);
  expect(motion.beats).toEqual(Array.from({ length: 9 }, (_, i) => i * 62));
  expect(motion.once).toBe(true);
  expect(motion.dip.top).toBeGreaterThan(motion.start.top);
  expect(motion.dip.box).toEqual(motion.start.box);
  expect(motion.dip.blank).toEqual(motion.start.blank);
  expect(motion.hold).toEqual(motion.start);
  expect(motion.overflow.flat()).toEqual([]);
});

test('the wordmark stays still on lesson entry and respects reduced motion', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.goto('/lessons/reason/');
  const brand = page.getByRole('link', { name: 'decodeLLMs, start page' });
  const count = () => brand.evaluate((link) => link.getAnimations({ subtree: true }).length);
  expect(await count()).toBe(0);
  await brand.focus();
  expect(await count()).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await brand.click();
  await expect(page.locator('.home')).toBeVisible();
  await expect(brand).toHaveText('decodeLLMs');
  expect(await count()).toBe(0);
});
