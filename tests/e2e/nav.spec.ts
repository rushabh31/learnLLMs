/**
 * Moving through a lesson: buttons, keys, swipes, the browser's own Back, addresses, resuming,
 * and what a reader without JavaScript or without motion gets.
 */
import { expect, test, type Page } from '@playwright/test';
import { course, open, press, screenKey, settle } from './walk';

const L = 'learn';

/** Press Continue until the address changes: on a small screen the figure face comes first. */
async function nextStep(page: Page): Promise<void> {
  const before = new URL(page.url()).hash;
  for (let k = 0; k < 3 && new URL(page.url()).hash === before; k++) await press(page, 'next');
}

test('Continue shows the words, then on a small screen the figure alone, then the next step', async ({ page }) => {
  await open(page, `${L}/2`);
  const step = page.locator(`#${L} .step.on`);
  const faces = await step.evaluate((e) => getComputedStyle(e).getPropertyValue('--faces').trim());
  await expect(step.locator('.step-text')).toBeVisible();
  if (faces === '2') {
    await expect(step.locator('.step-fig')).toBeHidden();
    await expect(step.locator('[data-fig]')).toBeEmpty();
    await press(page, 'next');
    expect(await screenKey(page)).toBe(`#${L}/2 fig`);
    await expect(step.locator('.step-text')).toBeHidden();
    await expect(step.locator('.step-fig')).toBeVisible();
    await press(page, 'back');
    expect(await screenKey(page)).toBe(`#${L}/2 text`);
    await press(page, 'next');
  } else {
    await expect(step.locator('.step-fig')).toBeVisible();
  }
  await expect(step.locator('[data-fig]')).not.toBeEmpty();
  await press(page, 'next');
  expect(await screenKey(page)).toBe(`#${L}/3 text`);
});

test('a figure marked wide gets the whole stage, also on a laptop', async ({ page }) => {
  await open(page, 'pretrain');
  const n = await page.locator('#pretrain .step[data-wide]').getAttribute('data-step');
  await open(page, `pretrain/${n}`);
  expect(await page.locator('#pretrain .step.on').evaluate((e) => getComputedStyle(e).getPropertyValue('--faces').trim())).toBe('2');
});

test('after a step change the new step has the focus and its number is announced', async ({ page }) => {
  await open(page, L);
  await press(page, 'next');
  await expect(page.locator(`#${L} .step.on`)).toBeFocused();
  await expect(page.locator(`#${L} .pg-n`)).toHaveText(/^Step 2 of \d+$/);
});

test('optional steps hang off the summary and lead on to the check', async ({ page }) => {
  await open(page, L);
  const take = await page.locator(`#${L} .step[data-kind="take"]`).getAttribute('data-step');
  const check = await page.locator(`#${L} .step[data-kind="check"]`).getAttribute('data-step');
  await open(page, `${L}/${take}`);
  await press(page, 'next');
  expect(await screenKey(page), 'Continue keeps to the main path').toBe(`#${L}/${check} text`);
  await press(page, 'back');
  await page.locator(`#${L} .deeper a`).first().click();
  await expect.poll(() => screenKey(page)).toBe(`#${L}/${Number(take) + 1} text`);
  await settle(page);
  for (let k = 0; k < 20 && !(await screenKey(page)).startsWith(`#${L}/${check} `); k++) {
    await expect(page.locator(`#${L} .step.on`)).toHaveAttribute('data-optional', '');
    await press(page, 'next');
  }
  expect(await screenKey(page)).toBe(`#${L}/${check} text`);
});

test('an advanced section is opened only by its own link', async ({ page }) => {
  const id = course.lessons.find((l) => l.more.some((m) => m.advanced))?.id;
  test.skip(!id, 'no lesson has an advanced section');
  await open(page, id!);
  const deep = page.locator(`#${id} .step[data-deep]`);
  const first = Number(await deep.first().getAttribute('data-step'));
  const take = await page.locator(`#${id} .step[data-kind="take"]`).getAttribute('data-step');
  const check = await page.locator(`#${id} .step[data-kind="check"]`).getAttribute('data-step');

  // the other optional steps walk past it, on the way to the check
  await open(page, `${id}/${take}`);
  await page.locator(`#${id} .deeper a`).first().click();
  await settle(page);
  for (let k = 0; k < 20 && !(await screenKey(page)).startsWith(`#${id}/${check} `); k++) {
    await expect(page.locator(`#${id} .step.on`)).not.toHaveAttribute('data-deep', '');
    await press(page, 'next');
  }
  expect(await screenKey(page)).toBe(`#${id}/${check} text`);

  // its own link opens it, Continue goes through all of it, and Back from its first step returns to the summary
  await open(page, `${id}/${take}`);
  await page.locator(`#${id} .deeper a[href="#${id}/${first}"]`).click();
  await expect.poll(() => screenKey(page)).toBe(`#${id}/${first} text`);
  await settle(page);
  await press(page, 'back');
  expect(await screenKey(page)).toBe(`#${id}/${take} text`);
  await open(page, `${id}/${first}`);
  const seen = new Set<string>();
  for (let k = 0; k < 40 && (await page.locator(`#${id} .step.on[data-deep]`).count()); k++) {
    seen.add((await screenKey(page)).split(' ')[0]);
    await press(page, 'next');
  }
  expect(seen.size).toBe(await deep.count());
});

test('the last Continue opens the next lesson, the first Back the previous one', async ({ page }) => {
  const i = course.lessons.findIndex((l) => l.id === L);
  const after = course.lessons[i + 1];
  await open(page, L);
  await expect(page.locator(`#${L} .pg-back`)).toHaveAttribute('href', '#' + course.lessons[i - 1].id);
  const last = await page.locator(`#${L}`).getAttribute('data-steps');
  await open(page, `${L}/${last}`);
  await expect(page.locator(`#${L} .pg-next`)).toHaveText(`Next: ${after.title}`);
  await press(page, 'next');
  expect(await screenKey(page)).toBe(`#${after.id}/1 text`);

  const end = course.lessons[course.lessons.length - 1];
  await open(page, end.id);
  await open(page, `${end.id}/${await page.locator(`#${end.id}`).getAttribute('data-steps')}`);
  await expect(page.locator(`#${end.id} .pg-next`)).toHaveAttribute('href', '#home');
});

test('a step number past the end shows the last step', async ({ page }) => {
  await page.goto(`/#${L}/999`);
  await settle(page);
  await expect(page.locator(`#${L} .step.on`)).toHaveAttribute('data-kind', 'check');
});

test('the keyboard moves between screens', async ({ page }) => {
  await open(page, L);
  const moves = async (key: string, to: string): Promise<void> => {
    await page.keyboard.press(key);
    await expect.poll(() => screenKey(page)).toBe(to);
    await settle(page);
  };
  await moves('ArrowRight', `#${L}/2 text`);
  await moves('ArrowLeft', `#${L}/1 text`);
  await moves('PageDown', `#${L}/2 text`);
  await moves('PageUp', `#${L}/1 text`);

  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Alt+PageDown');
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'probe';
    document.querySelector('.view.on .step.on .step-text')!.appendChild(input);
    input.focus();
  });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  expect(await screenKey(page), 'modifiers and form fields are left alone').toBe(`#${L}/1 text`);
});

test('forward keys do nothing while the quiz is running', async ({ page }) => {
  const id = course.lessons.find((l) => l.body.some((b) => b.type === 'quiz'))!.id;
  await open(page, id);
  const n = Number(await page.locator(`#${id} .step:has(.quiz)`).getAttribute('data-step'));
  await open(page, `${id}/${n}`);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  expect(await screenKey(page)).toBe(`#${id}/${n} text`);
  await press(page, 'back');
  expect(await screenKey(page)).toBe(`#${id}/${n - 1} text`);
});

test('the browser Back button goes back one step', async ({ page }) => {
  await open(page, L);
  await nextStep(page);
  await nextStep(page);
  expect(new URL(page.url()).hash).toBe(`#${L}/3`);
  await page.goBack();
  await expect.poll(() => screenKey(page)).toBe(`#${L}/2 text`);
  expect(new URL(page.url()).hash).toBe(`#${L}/2`);
});

test('a reload stays on the same step', async ({ page }) => {
  await open(page, `${L}/4`);
  await page.reload();
  await settle(page);
  expect(await screenKey(page)).toBe(`#${L}/4 text`);
});

test('the start page resumes at the step the learner left', async ({ page }) => {
  const first = course.lessons[0];
  await open(page, `${first.id}/3`);
  await open(page, 'home');
  const cta = page.locator('#cta');
  await expect(cta).toHaveText(`Continue with lesson 1`);
  await cta.click();
  await expect.poll(() => screenKey(page)).toBe(`#${first.id}/3 text`);
});

test('a click beside the lesson list closes it', async ({ page, viewport }) => {
  test.skip(!viewport || viewport.width < 760 || viewport.height < 521, 'the list is a full sheet here');
  await open(page, 'home');
  await page.locator('#menu-btn').click();
  await settle(page);
  await page.mouse.click(8, viewport!.height - 8);
  await expect(page.locator('#toc')).toBeHidden();
});

test.describe('swipe', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'touch screens only');

  /** A real touch gesture, sent through the browser's own input pipeline. */
  async function swipe(page: Page, dx: number, dy: number): Promise<void> {
    const size = page.viewportSize()!;
    const [x, y] = [size.width / 2 - dx / 2, size.height / 2 - dy / 2];
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: string, k: number): Promise<unknown> =>
      cdp.send('Input.dispatchTouchEvent', {
        type: type as 'touchStart',
        touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * k, y: y + dy * k }],
      });
    await touch('touchStart', 0);
    for (let k = 1; k <= 6; k++) await touch('touchMove', k / 6);
    await touch('touchEnd', 1);
    await cdp.detach();
  }

  test('left is Continue, right is Back, up and down are neither', async ({ page }) => {
    await open(page, L);
    await swipe(page, -200, 10);
    await expect.poll(() => screenKey(page)).toBe(`#${L}/2 text`);
    await settle(page);
    await swipe(page, 200, -10);
    await expect.poll(() => screenKey(page)).toBe(`#${L}/1 text`);
    await settle(page);
    await swipe(page, -90, 160);
    await swipe(page, -30, 0);
    await page.waitForTimeout(400);
    expect(await screenKey(page)).toBe(`#${L}/1 text`);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the course is one long article with all its words', async ({ page }) => {
    await page.goto('/');
    const res = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll('[data-b]:not([data-fig]):not([data-quiz])')];
      return {
        blocks: blocks.length,
        hidden: blocks.filter((e) => !e.checkVisibility() || !e.getBoundingClientRect().height).map((e) => e.getAttribute('data-b')),
        tall: document.scrollingElement!.scrollHeight > innerHeight,
      };
    });
    expect(res.blocks).toBeGreaterThan(150);
    expect(res.hidden).toEqual([]);
    expect(res.tall, 'the page scrolls').toBe(true);
    for (const l of course.lessons) await expect(page.locator(`#${l.id} h1`)).toBeVisible();
    await expect(page.locator(`#${L} .pager`)).toBeHidden();
  });
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('steps change without animation', async ({ page }) => {
    await open(page, L);
    await press(page, 'next');
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });

  test('the quiz score is there at once, with no counting up', async ({ page }) => {
    const id = course.lessons.find((l) => l.body.some((b) => b.type === 'quiz'))!.id;
    await open(page, id);
    await open(page, `${id}/${await page.locator(`#${id} .step:has(.quiz)`).getAttribute('data-step')}`);
    const score = await page.locator(`#${id} .quiz`).evaluate((host) => {
      const data = JSON.parse((host as HTMLElement).dataset.quiz!) as { questions: { a: number }[] };
      for (const q of data.questions) {
        host.querySelectorAll<HTMLElement>('.co button')[q.a].click();
        host.querySelector<HTMLElement>('.quiz-next button')!.click();
      }
      return host.querySelector('.score')?.textContent;
    });
    expect(score).toMatch(/^(\d+) of \1$/);
  });
});
