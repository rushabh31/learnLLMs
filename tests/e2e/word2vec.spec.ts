import { expect, test, type Locator, type Page } from '@playwright/test';
import { toPaperSteps } from '../../src/content/steps';
import { course, open, press, settle } from './walk';

const id = 'word2vec';
const steps = toPaperSteps(course.papers.find((p) => p.id === id)!);

test.use({ reducedMotion: 'reduce' });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('llm-depth')) localStorage.setItem('llm-depth', '1');
  });
});

/** Open the screen that holds a figure, on the face that shows it. */
async function show(page: Page, name: string): Promise<Locator> {
  await open(page, `${id}/${steps.findIndex((s) => s.fig?.name === name) + 1}`);
  const fig = page.locator(`.step.on [data-fig="${name}"]`);
  if (!(await fig.isVisible())) await press(page, 'next');
  return fig;
}

async function depth(page: Page, level: 1 | 2 | 3): Promise<void> {
  await page.locator('.view.on .pg-depth').click();
  await page.locator(`#depth [data-depth="${level}"]`).click();
  await settle(page);
}

const next = (fig: Locator) => fig.getByRole('button', { name: 'Next', exact: true });
const back = (fig: Locator) => fig.getByRole('button', { name: 'Back', exact: true });

/** What scrolls or spills on the screen as it is now. */
const overflows = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const doc = document.scrollingElement!;
    const out: string[] = [];
    if (doc.scrollWidth > innerWidth || doc.scrollHeight > innerHeight) out.push('the document scrolls');
    for (const e of document.querySelectorAll<HTMLElement>('.view.on .step.on, .view.on .step.on *')) {
      if (!(e instanceof HTMLElement) || e instanceof HTMLInputElement || !e.checkVisibility()) continue;
      const s = getComputedStyle(e);
      if (s.display === 'inline' || s.display === 'contents') continue;
      const slack = s.overflowX === 'visible' && s.overflowY === 'visible' ? 3 : 1;
      if (e.scrollHeight > e.clientHeight + slack) out.push(`${e.className} is too tall by ${e.scrollHeight - e.clientHeight}px`);
      if (e.scrollWidth > e.clientWidth + slack) out.push(`${e.className} is too wide by ${e.scrollWidth - e.clientWidth}px`);
    }
    return out;
  });

test('the storyboard steps through four beats and starts again', async ({ page }) => {
  const fig = await show(page, 'word2vec-window');
  const title = fig.locator('.story-title');
  const titles = ['Cover one word', 'Neighbours guess', 'Check and nudge', 'Same gap, same nudges'];
  const captions = new Set<string>();
  await expect(back(fig)).toBeDisabled();
  for (const [i, name] of titles.entries()) {
    if (i) await next(fig).click();
    await expect(title).toHaveText(`${i + 1} of 4 · ${name}`);
    await expect(fig.getByRole('img', { name: `One round of the guessing game: ${name}` })).toBeVisible();
    captions.add(await fig.locator('.fig-say').innerText());
  }
  expect(captions.size).toBe(4);
  await expect(next(fig)).toHaveCount(0);
  await fig.getByRole('button', { name: 'Start again' }).click();
  await expect(title).toContainText('1 of 4');
  await expect(next(fig)).toBeVisible();
});

test('Back hands the focus to Next when it reaches the first beat', async ({ page }) => {
  const fig = await show(page, 'word2vec-window');
  await next(fig).focus();
  await page.keyboard.press('Enter');
  await expect(next(fig)).toBeFocused();
  await back(fig).focus();
  await page.keyboard.press('Enter');
  await expect(back(fig)).toBeDisabled();
  await expect(next(fig)).toBeFocused();
});

test('Closer adds the other game, and In full the size of the window', async ({ page }) => {
  const fig = await show(page, 'word2vec-window');
  const game = fig.getByRole('group', { name: 'Game' });
  const size = fig.getByRole('slider', { name: 'Neighbours on each side' });
  await next(fig).click();
  await expect(game).toBeHidden();
  await depth(page, 2);
  await expect(game).toBeVisible();
  await expect(size).toBeHidden();
  const caption = fig.locator('.fig-say');
  await expect(caption).toContainText('the only help');
  await game.getByRole('button', { name: 'Skip-gram' }).click();
  await expect(caption).toHaveText('Skip-gram shows the word and asks for its neighbours.');
  await expect(fig.locator('.w2v-arrow')).toHaveCount(2);
  await depth(page, 3);
  await size.press('End');
  await expect(fig.locator('.w2v-arrow')).toHaveCount(4);
  // the other game belongs to this beat only
  await next(fig).click();
  await expect(caption).toContainText('nudged towards');
  await expect(game).toBeHidden();
});

test('a depth chosen on another screen is there when the reader comes back', async ({ page }) => {
  const fig = await show(page, 'word2vec-arrow');
  await expect(fig.locator('.story-title')).toContainText('1 of 2');
  const at = await page.locator('.view.on .step.on').getAttribute('data-step');
  await open(page, `${id}/2`);
  await depth(page, 3);
  await open(page, `${id}/${at}`);
  if (!(await fig.isVisible())) await press(page, 'next');
  await expect(fig.locator('.story-title')).toContainText('1 of 12');
});

test('nearest neighbours are read from the course model', async ({ page }) => {
  const fig = await show(page, 'word2vec-near');
  await expect(fig.getByText('Real model')).toBeVisible();
  await expect(fig.locator('.fig-say')).toContainText('Closest to cat: kitten.');
  await fig.getByRole('button', { name: 'mat', exact: true }).click();
  await expect(fig.locator('.bar-row .t').first()).toHaveText('rug');
  await expect(fig.locator('.fig-say')).toContainText('Closest to mat: rug.');
});

test('the results keep their answer back until it is asked for', async ({ page }) => {
  const fig = await show(page, 'word2vec-evidence');
  for (const share of ['24%', '55%', '64%', '59%']) await expect(fig.getByText(share, { exact: true })).toBeVisible();
  await expect(fig.getByText('Norway')).toHaveCount(0);
  await fig.getByRole('button', { name: 'Show the answer' }).click();
  await expect(fig.locator('.w2v-word.look')).toHaveText('Norway');
  await expect(fig.locator('.fig-say')).toContainText('55%');
  await expect(fig.locator('.fig-say')).toContainText('24%');
});

test('the gentle maths stops at the landing word, and In full goes on to the score', async ({ page }) => {
  const fig = await show(page, 'word2vec-arrow');
  await expect(fig.locator('.story-title')).toHaveText('1 of 2 · Take one step');
  await next(fig).click();
  await expect(fig.locator('.w2v-dot.look')).toContainText('smallest');
  await expect(fig.getByRole('button', { name: 'Start again' })).toBeVisible();
  await depth(page, 3);
  await expect(fig.locator('.story-title')).toContainText('2 of 12');
  for (let i = 2; i < 12; i++) await next(fig).click();
  await expect(fig.locator('.story-title')).toHaveText('12 of 12 · Keep the best word');
  await fig.getByRole('button', { name: 'smaller', exact: true }).click();
  await expect(fig.getByText('landing point')).toBeVisible();
});

test('the Idea path is short and has no credits screen', async ({ page }) => {
  await open(page, id);
  expect(await page.locator(`#${id} .step:not([data-optional])`).count()).toBeLessThanOrEqual(12);
  await expect(page.getByRole('heading', { name: 'Illustration credits' })).toHaveCount(0);
});

/** Pixels per unit of the drawing. A drawing shrinks instead of spilling when room runs out, so overflow cannot catch type that got too small. */
const scale = (fig: Locator): Promise<number> => fig.locator('.story-stage > svg').evaluate((svg: SVGSVGElement) => svg.getScreenCTM()!.a);

// fit.spec.ts presses only the first few buttons of a figure, at Idea: the last beats and the deeper controls are measured here.
for (const viewport of [
  // 15-unit labels stay about 14px on a phone and 13px on its side, with room for a CI runner's taller fonts
  { width: 390, height: 664, least: 0.88 },
  { width: 678, height: 466, least: 0.82 },
]) {
  test(`nothing scrolls at ${viewport.width}×${viewport.height}, on any beat at any depth`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const name of ['word2vec-window', 'word2vec-arrow']) {
      const fig = await show(page, name);
      for (const level of [1, 2, 3] as const) {
        await depth(page, level);
        for (;;) {
          const where = `${name} at depth ${level}, ${await fig.locator('.story-title').innerText()}`;
          expect(await overflows(page), where).toEqual([]);
          expect(await scale(fig), where).toBeGreaterThan(viewport.least);
          if (!(await next(fig).count())) break;
          await next(fig).click();
        }
        await fig.getByRole('button', { name: 'Start again' }).click();
      }
      await depth(page, 1);
    }
  });
}
