/**
 * Opens every page of the course in a real browser, walks every screen of it, and checks the things that break
 * silently: a visual that fails to mount, a script error, or a screen that scrolls sideways.
 * The list of lessons comes from the YAML, so new lessons are covered without touching this file.
 */
import { expect, test, type Page } from '@playwright/test';
import { course, exercise, open, pages, settle, walk } from './walk';

function errorsOn(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });

    for (const id of pages) {
      test(`${id} loads cleanly`, async ({ page }) => {
        test.setTimeout(120_000);
        const errors = errorsOn(page);
        await walk(page, id, async () => {
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
          // the check question and the quiz are used too: a running quiz holds Continue back
          await exercise(page, id, false, async () => undefined);
        });

        // every visual mounted, each at the moment its screen was first shown
        expect(await page.evaluate(() => (window as Window & { __visualErrors?: string[] }).__visualErrors ?? [])).toEqual([]);
        const empty = await page
          .locator(`#${id} [data-fig]`)
          .evaluateAll((hosts) => hosts.filter((h) => !h.childElementCount).map((h) => h.getAttribute('data-fig')));
        expect(empty, 'visuals that were never built').toEqual([]);

        expect(errors).toEqual([]);
      });
    }
  });
}

test('a right answer marks the lesson done and survives a reload', async ({ page }) => {
  const first = course.lessons[0];
  await open(page, first.id);
  const last = await page.locator(`#${first.id}`).getAttribute('data-steps');
  await open(page, `${first.id}/${last}`);
  const check = page.locator(`#${first.id} .check`);
  await check
    .locator('.co button')
    .nth((first.check?.answer ?? 1) - 1)
    .click();
  await expect(check.locator('.cw')).toContainText('Yes.');
  await page.goto('/');
  await settle(page);
  await page.locator('#menu-btn').click();
  await expect(page.locator(`#toc a[data-id="${first.id}"]`)).toHaveClass(/done/);
  await expect(page.locator(`#toc a[data-id="${course.lessons[1].id}"]`)).toHaveClass(/next/);
  await expect(page.locator('#cta')).toContainText('Continue with lesson 2');
});

test('the wordmark has the course name and identifies the start page', async ({ page }) => {
  await open(page, 'home');
  const wordmark = page.getByRole('link', { name: 'decodeLLMs, start page', exact: true });
  await expect(wordmark).toHaveText('decodeLLMs');
  await expect(page).toHaveTitle(/decodeLLMs/);
});

test('the start page does not fetch the large italic font', async ({ page }) => {
  // the wordmark has its own 1 kB cut of it; any other italic text on this page would bring the 147 kB file back
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await open(page, 'home');
  await page.evaluate(() => document.fonts.ready);
  expect(
    asked.filter((u) => u.endsWith('.woff2')),
    'font requests are being seen',
  ).not.toEqual([]);
  expect(asked.filter((u) => u.includes('opsz-italic'))).toEqual([]);
});

test('the theme switch flips and remembers', async ({ page }) => {
  await open(page, 'home');
  const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('#theme-btn').click();
  const after = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(after).not.toBe(before);
  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(after);
});

test('the quiz can be finished', async ({ page }) => {
  const host = course.lessons.find((l) => l.body.some((b) => b.type === 'quiz'));
  test.skip(!host, 'no quiz in the course');
  if (!host) return;
  const quiz = host.body.find((b) => b.type === 'quiz');
  if (quiz?.type !== 'quiz') return;
  await open(page, host.id);
  const n = await page.locator(`#${host.id} .step:has(.quiz)`).getAttribute('data-step');
  await open(page, `${host.id}/${n}`);
  const box = page.locator(`#${host.id} .quiz`);
  const next = page.locator(`#${host.id} .pg-next`);
  for (const q of quiz.quiz.questions) {
    await expect(next, 'Continue steps aside while questions are running').toBeHidden();
    await box
      .locator('.co button')
      .nth(q.answer - 1)
      .click();
    await box.locator('.quiz-next button').click();
  }
  await expect(box.locator('.score')).toHaveText(`${quiz.quiz.questions.length} of ${quiz.quiz.questions.length}`);
  await expect(next).toBeVisible();
});
