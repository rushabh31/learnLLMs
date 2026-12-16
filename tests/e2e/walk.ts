/**
 * Driving the course in a browser, shared by the smoke, fit and contrast tests: go to a page, press Continue
 * through every screen (text faces, figure faces, optional steps), and use what is on a screen.
 * The list of lessons comes from the YAML, so new lessons are covered without touching the tests.
 */
import { expect, type Page } from '@playwright/test';
import { loadCourse } from '../../src/content/load';

const loaded = loadCourse(process.cwd()).course;
if (!loaded) throw new Error('content has errors: run `npm run content:check`');
export const course = loaded;
export const pages = ['home', ...course.lessons.map((l) => l.id)];

/** `FIT_FIGS=0` leaves figure faces out of the fit and contrast checks. */
export const FIGS = process.env.FIT_FIGS !== '0';

/** Wait until the step on screen has its figures and has finished sliding in. */
export async function settle(page: Page): Promise<void> {
  await page.locator('.view.on .step.on[data-ready]').waitFor();
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSAnimation && ['step-in', 'sheet'].includes(a.animationName))
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

export async function open(page: Page, hash: string): Promise<void> {
  await page.goto('/#' + hash);
  const id = hash.split('/')[0];
  const n = hash.split('/')[1];
  await page.locator(n ? `#${id}.on .step.on[data-step="${n}"]` : `#${id}.on`).waitFor();
  await settle(page);
}

/** Which screen is showing: page, step and face. Read from the DOM, which changes a moment after the address does. */
function key(): string {
  const view = document.querySelector('.view.on');
  const step = view?.querySelector<HTMLElement>('.step.on');
  return `#${view?.id}/${step?.dataset.step ?? 1} ${step?.dataset.face ?? 'text'}`;
}
export const screenKey = (page: Page): Promise<string> => page.evaluate(key);

/** Press Continue or Back and wait for the screen to change. */
export async function press(page: Page, which: 'next' | 'back'): Promise<void> {
  const before = await screenKey(page);
  await page.locator(`.view.on .pg-${which}`).click();
  await page.waitForFunction(`(${key.toString()})() !== ${JSON.stringify(before)}`);
  await settle(page);
}

const inLesson = async (page: Page, id: string): Promise<boolean> => (await screenKey(page)).startsWith(`#${id}/`);

/**
 * Show every screen of a page and call `onScreen` on each: the main path with Continue, then every
 * optional step that has not been reached yet. `onScreen` must leave the screen where Continue works.
 * Returns the number of screens on the main path.
 */
export async function walk(page: Page, id: string, onScreen: () => Promise<void>): Promise<number> {
  await open(page, id);
  if (id === 'home') {
    await onScreen();
    return 1;
  }
  let main = 0;
  for (; main < 80 && (await inLesson(page, id)); main++) {
    await onScreen();
    await press(page, 'next');
  }
  expect(main, `${id}: Continue should leave the lesson within 80 screens`).toBeLessThan(80);

  const optional = await page.locator(`#${id} .step[data-optional]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-step')));
  const seen = new Set<string | null>();
  for (const n of optional) {
    if (seen.has(n)) continue;
    await open(page, `${id}/${n}`);
    for (let k = 0; k < 80; k++) {
      const step = page.locator(`#${id} .step.on`);
      if ((await step.getAttribute('data-optional')) === null) break;
      seen.add(await step.getAttribute('data-step'));
      await onScreen();
      await press(page, 'next');
    }
  }
  return main;
}

const wait = (page: Page, ms: number): Promise<void> =>
  page.evaluate((t) => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => void setTimeout(done, t)))), ms);

/**
 * Use whatever the current screen offers (the check question, the quiz, a figure's controls)
 * and call `after` in every state this produces.
 */
export async function exercise(page: Page, id: string, figures: boolean, after: (what: string) => Promise<void>): Promise<void> {
  const step = page.locator('.view.on .step.on');

  const check = step.locator('.check[data-check]');
  if (await check.isVisible()) {
    const answer = Number(await check.getAttribute('data-answer'));
    const options = check.locator('.co button');
    if (await options.nth(answer).isDisabled()) return; // already answered on an earlier pass
    await options.nth(answer === 0 ? 1 : 0).click();
    await wait(page, 400);
    await after('wrong answer');
    await options.nth(answer).click();
    await wait(page, 600);
    await after('right answer');
    return;
  }

  const quiz = step.locator('.quiz[data-quiz]');
  if (await quiz.isVisible()) {
    const data = JSON.parse((await quiz.getAttribute('data-quiz')) ?? '') as { questions: { a: number; o: string[] }[] };
    for (const [k, q] of data.questions.entries()) {
      if (q.o.length > 1) {
        await quiz
          .locator('.co button')
          .nth(q.a === 0 ? 1 : 0)
          .click();
        await wait(page, 400);
        await after(`question ${k + 1}, wrong`);
      }
      await quiz.locator('.co button').nth(q.a).click();
      await wait(page, 400);
      await after(`question ${k + 1}, right`);
      await quiz.locator('.quiz-next button').click();
      if (k < data.questions.length - 1) {
        await wait(page, 100);
        await after(`question ${k + 2}`);
      }
    }
    await wait(page, 800);
    await after('quiz result');
    return;
  }

  if (!figures) return;
  const fig = id === 'home' ? step.locator('.demo') : step.locator('.step-fig');
  if (!(await fig.isVisible())) return;

  const ranges = fig.locator('input[type=range]');
  for (let i = 0; i < (await ranges.count()); i++) {
    for (const at of ['min', 'max', 'middle']) {
      const range = ranges.nth(i);
      if (!(await range.isVisible()) || (await range.isDisabled())) continue;
      await range.evaluate((el: HTMLInputElement, where) => {
        const [lo, hi] = [Number(el.min || 0), Number(el.max || 100)];
        el.value = String(where === 'min' ? lo : where === 'max' ? hi : (lo + hi) / 2);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, at);
      await wait(page, 400);
      await after(`slider ${i + 1} at ${at}`);
    }
  }
  for (let k = 0; k < 10; k++) {
    // queried again every time: a click may add, remove or disable buttons
    const buttons = fig.locator('button:enabled').filter({ visible: true });
    if (k >= (await buttons.count())) break;
    const b = buttons.nth(k);
    const name = ((await b.textContent()) ?? '').trim();
    await b.click({ timeout: 5000 });
    await wait(page, 400);
    await after(`after "${name}"`);
    if (/train|fine-tune|run|roll|nudge|play/i.test(name)) {
      await wait(page, 1500);
      await after(`1.5 s after "${name}"`);
    }
  }
}
