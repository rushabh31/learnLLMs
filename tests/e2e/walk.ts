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
/** `E2E_ONLY=shrink,calibrate` walks only the named pages, for work on a few lessons. */
const only = process.env.E2E_ONLY?.split(',');
/** Every page of the site, by the id of its view: the start, each lesson, the list of papers, each paper. */
export const pages = [
  'home',
  ...course.lessons.map((l) => l.id),
  ...(course.papersPage ? ['papers'] : []),
  ...course.papers.map((p) => p.id),
].filter((id) => !only || only.includes(id));
/** Pages that are one screen and have no pager. */
export const single = (id: string): boolean => id === 'home' || id === 'papers';

/** The address of a page, and of one of its steps: url('learn'), url('learn/3'). */
export function url(hash: string): string {
  const [id, n] = hash.split('/');
  const path =
    id === 'home' ? '' : id === 'papers' ? 'papers/' : course.papers.some((p) => p.id === id) ? `papers/${id}/` : `lessons/${id}/`;
  return '/' + path + (n ? '#' + n : '');
}

/** `FIT_FIGS=0` leaves figure faces out of the fit and contrast checks. */
export const FIGS = process.env.FIT_FIGS !== '0';

/** Wait until no figure on screen is still training something it shows when it opens (`UI.work`). */
const idle = (page: Page): Promise<unknown> => page.waitForFunction(() => !document.querySelector('.view.on .step.on [data-busy]'));

/** Wait until the step on screen has its figures and has finished sliding in. */
export async function settle(page: Page): Promise<void> {
  await page.locator('.view.on .step.on[data-ready]').waitFor();
  await idle(page);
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
  // on the page already: only the step changes, and the figures built so far stay
  const [path, step] = url(hash).split('#');
  if (new URL(page.url()).pathname === path) await page.evaluate((n) => (location.hash = n), step ?? '1');
  else await page.goto(url(hash));
  const welcome = page.locator('#depth-welcome[open]');
  if (await welcome.isVisible()) await welcome.locator('[data-depth="1"]').click();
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
/** '' while the browser is between two pages. */
export const screenKey = (page: Page): Promise<string> => page.evaluate(key).catch(() => '');

/** Press Continue or Back and wait for the screen to change. */
export async function press(page: Page, which: 'next' | 'back'): Promise<void> {
  const before = await screenKey(page);
  await page.locator(`.view.on .pg-${which}`).click();
  await page.waitForFunction(`(${key.toString()})() !== ${JSON.stringify(before)}`);
  await settle(page);
}

/** Continue would leave this page now: there is no step left on its path, and no figure face left to flip to. */
const leaves = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const step = document.querySelector<HTMLElement>('.view.on .step.on')!;
    const next = document.querySelector('.view.on .pg-next')!;
    const flips = getComputedStyle(step).getPropertyValue('--faces').trim() === '2' && step.dataset.face !== 'fig';
    return !flips && !next.getAttribute('href')!.startsWith('#');
  });

/**
 * Show every screen of a page and call `onScreen` on each: the main path with Continue, then every
 * optional step that has not been reached yet. `onScreen` must leave the screen where Continue works.
 * The walk stops on the last screen: the next Continue would load another page. Returns the number of screens on the main path.
 */
export async function walk(page: Page, id: string, onScreen: () => Promise<void>): Promise<number> {
  await open(page, id);
  if (single(id)) {
    await onScreen();
    return 1;
  }
  let main = 0;
  for (let last = false; main < 80 && !last; main++) {
    await onScreen();
    last = await leaves(page);
    if (!last) await press(page, 'next');
  }
  expect(main, `${id}: Continue should reach the end of the page within 80 screens`).toBeLessThan(80);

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
      if (await leaves(page)) break;
      await press(page, 'next');
    }
  }
  return main;
}

const wait = async (page: Page, ms: number): Promise<void> => {
  await page.evaluate(
    (t) => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => void setTimeout(done, t)))),
    ms,
  );
  await idle(page);
};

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
  // The home card also contains a depth popover. Exercise it separately so it cannot cover the word buttons.
  const fig = id === 'home' ? step.locator('[data-fig="home-demo"]') : step.locator('.step-fig');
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
    try {
      await b.click({ timeout: 5000 });
    } catch (e) {
      // an animation can disable its own button between the count and the click
      if (k >= (await buttons.count())) break;
      throw e;
    }
    await wait(page, 400);
    await after(`after "${name}"`);
    if (/train|fine-tune|run|roll|nudge|play/i.test(name)) {
      await wait(page, 1500);
      await after(`1.5 s after "${name}"`);
    }
  }
  if (id === 'home') {
    const depth = step.locator('.pg-depth');
    const initial = await depth.getAttribute('data-depth');
    for (const level of ['1', '2', '3'].filter((n) => n !== initial).concat(initial!)) {
      await depth.click();
      await page.locator(`#depth [data-depth="${level}"]`).click();
      await expect(depth).toHaveAttribute('data-depth', level);
      await page.locator('#home .stage').evaluate((el) => (el.scrollTop = el.scrollHeight));
      await after(`home prediction at depth ${level}`);
    }
  }
}
