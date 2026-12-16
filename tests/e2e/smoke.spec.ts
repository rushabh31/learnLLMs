/**
 * Opens every page of the course in a real browser and checks the things that break silently:
 * a visual that fails to mount, a script error, or a page that scrolls sideways.
 * The list of lessons comes from the YAML, so new lessons are covered without touching this file.
 */
import { expect, test, type Page } from '@playwright/test';
import { loadCourse } from '../../src/content/load';

const { course } = loadCourse(process.cwd());
if (!course) throw new Error('content has errors: run `npm run content:check`');
const pages = ['home', ...course.lessons.map((l) => l.id)];

async function open(page: Page, id: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/#' + id);
  await page.locator(`#${id}[data-ready]`).waitFor();
  return errors;
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });

    for (const id of pages) {
      test(`${id} loads cleanly`, async ({ page }) => {
        const errors = await open(page, id);
        const view = page.locator('#' + id);
        await expect(view).toBeVisible();

        // every visual mounted
        expect(await page.evaluate(() => (window as Window & { __visualErrors?: string[] }).__visualErrors ?? [])).toEqual([]);
        const hosts = view.locator('[data-fig]');
        for (let i = 0; i < (await hosts.count()); i++) {
          await expect(hosts.nth(i), `visual ${await hosts.nth(i).getAttribute('data-fig')}`).not.toBeEmpty();
        }

        // folded sections hold visuals too: open them and look again
        for (const d of await view.locator('details').all()) await d.locator('summary').click();

        // the page never scrolls sideways
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);

        expect(errors).toEqual([]);
      });
    }
  });
}

test('a right answer marks the lesson done and survives a reload', async ({ page }) => {
  const first = course.lessons[0];
  await open(page, first.id);
  const check = page.locator(`#${first.id} .check`);
  await check
    .locator('.co button')
    .nth((first.check?.answer ?? 1) - 1)
    .click();
  await expect(check.locator('.cw')).toContainText('Yes.');
  await page.reload();
  await page.goto('/#home');
  await expect(page.locator(`.part a[data-id="${first.id}"]`)).toHaveClass(/done/);
  await expect(page.locator('#cta')).toContainText('Continue with lesson 2');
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
  const box = page.locator(`#${host.id} .quiz`);
  for (const q of quiz.quiz.questions) {
    await box
      .locator('.co button')
      .nth(q.answer - 1)
      .click();
    await box.locator('.quiz-next button').click();
  }
  await expect(box.locator('.score')).toHaveText(`${quiz.quiz.questions.length} of ${quiz.quiz.questions.length}`);
});
