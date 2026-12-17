import { expect, test, type Locator, type Page } from '@playwright/test';
import { open, press, walk } from './walk';

async function figure(page: Page, id: string): Promise<Locator> {
  await open(page, 'bpe');
  const step = await page.locator(`.view.on .step:has([data-fig="bpe-${id}"])`).getAttribute('data-step');
  await open(page, `bpe/${step}`);
  const host = page.locator(`.step.on [data-fig="bpe-${id}"]`);
  if (!(await host.isVisible())) await press(page, 'next');
  await expect(host).toBeVisible();
  return host;
}

const next = (host: Locator): Locator => host.getByRole('button', { name: 'Next', exact: true });
const go = async (host: Locator, times: number): Promise<void> => {
  for (let i = 0; i < times; i++) await next(host).click();
};
async function depth(page: Page, level: number): Promise<void> {
  await page.locator('.view.on .pg-depth').click();
  await page.locator(`#depth [data-depth="${level}"]`).click();
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
});

test('the storyboard finds the commonest pair and glues it, over five beats', async ({ page }) => {
  const host = await figure(page, 'case');
  const back = host.getByRole('button', { name: 'Back', exact: true });
  const title = host.locator('.story-title');
  await expect(title).toContainText('1 of 5');
  await expect(back).toBeDisabled();
  await expect(host.getByRole('slider')).toHaveCount(0);
  await expect(host.locator('.bpe-tile.look')).toHaveCount(0);

  await go(host, 1);
  await expect(host.locator('.bpe-count')).toContainText('10 times');
  await expect(host.locator('.bpe-tile.look')).toHaveText(['c', 'a', 'c', 'a', 'c', 'a']);
  await expect(host.locator('.bpe-count small')).toBeHidden();

  await go(host, 1);
  await expect(host.locator('.bpe-tile.look')).toHaveText(['ca', 'ca', 'ca']);
  await expect(host.locator('.bpe-join')).toHaveText(['c+a']);

  await go(host, 1);
  await expect(host.locator('.bpe-count')).toContainText('8 times');
  await expect(host.locator('.bpe-join')).toHaveText(['c+a', 'ca+t']);
  await expect(host.locator('.bpe-tile.look')).toHaveText(['cat', 'cat']);

  await go(host, 1);
  await expect(title).toContainText('5 of 5');
  await expect(host.locator('.bpe-join')).toHaveCount(3);
  await expect(host.locator('.bpe-word').first().locator('.bpe-tile')).toHaveText(['cat']);
  await host.getByRole('button', { name: 'Start again' }).click();
  await expect(title).toContainText('1 of 5');
});

test('keyboard focus moves to Next when Back becomes disabled', async ({ page }) => {
  const host = await figure(page, 'case');
  const back = host.getByRole('button', { name: 'Back', exact: true });
  await next(host).press('Enter');
  await back.press('Enter');
  await expect(back).toBeDisabled();
  await expect(next(host)).toBeFocused();
});

test('at Closer the slider changes which joins win, and Idea puts them back', async ({ page }) => {
  const host = await figure(page, 'case');
  await depth(page, 2);
  const slider = host.getByRole('slider', { name: 'Copies of cap' });
  await slider.press('End');
  await expect(host.locator('.story-title')).toContainText('5 of 5');
  await expect(host.locator('.bpe-join')).toHaveText(['c+a', 'p+', 'ca+p']);
  await expect(host.locator('.fig-say')).toContainText('different pieces win');

  await depth(page, 1);
  await expect(slider).toBeHidden();
  await expect(host.locator('.bpe-join')).toHaveText(['c+a', 'ca+t', 'cat+']);
  await expect(host.locator('.bpe-times').nth(2)).toHaveText('× 2');
});

test('in full the runner-up pair sits under the count', async ({ page }) => {
  const host = await figure(page, 'case');
  await go(host, 1);
  await depth(page, 3);
  await expect(host.locator('.bpe-count small')).toHaveText('Next best: a t, 8 times');
});

test('the same joins read catnap, which was never in the training text', async ({ page }) => {
  const host = await figure(page, 'read');
  await expect(host.locator('.bpe-tiles .bpe-tile')).toHaveText(['c', 'a', 't', 'n', 'a', 'p', '']);
  await go(host, 3);
  await expect(host.locator('.fig-say')).toContainText('needs a word to end after cat');
  await go(host, 1);
  await expect(host.locator('.bpe-tiles .bpe-tile')).toHaveText(['cat', 'n', 'a', 'p', '']);
  await expect(host.locator('.bpe-tile.known')).toHaveText('cat');
  await expect(host.locator('.bpe-slot')).toContainText('Whole-word list: unknown');
  await expect(host.locator('.bpe-tile.look')).toHaveCount(0);
});

test('the results give both sides of the finding, with BLEU only in full', async ({ page }) => {
  const host = await figure(page, 'results');
  await expect(host.locator('.bpe-bar b')).toHaveText(['36.8', '41.8']);
  await expect(host.locator('.bpe-bar small').first()).toBeHidden();
  const bleu = host.getByRole('button', { name: 'Whole test', includeHidden: true });
  await expect(bleu).toBeHidden();
  await host.getByRole('button', { name: 'Never-seen words' }).click();
  await expect(host.locator('.bpe-bar b')).toHaveText(['36.8', '33.6']);
  await expect(host.locator('.fig-say')).toContainText('whole words won by 3.2 points');

  await depth(page, 3);
  await bleu.click();
  await expect(host.locator('.bpe-bar b')).toHaveText(['24.2', '24.7']);
  await depth(page, 1);
  await expect(host.locator('.bpe-bar b')).toHaveText(['36.8', '41.8']);
});

test('Idea is at most 13 steps, draws the end mark as a dot and has no credits screen', async ({ page }) => {
  await open(page, 'bpe');
  const idea = page.locator('#bpe .step:not([data-optional])');
  expect(await idea.count()).toBeLessThanOrEqual(13);
  await expect(page.locator('#bpe').getByText('Illustration credits')).toHaveCount(0);
  for (const id of ['case', 'read']) {
    const host = await figure(page, id);
    for (let i = 0; i < 5; i++) {
      expect(await host.innerText()).not.toMatch(/[▮·]\s*$/m);
      expect(await host.locator('.story-stage').innerText()).not.toContain('▮');
      if (i < 4) await next(host).click();
    }
  }
  expect((await idea.allInnerTexts()).join(' ')).not.toContain('▮');
});

for (const [width, height] of [
  [390, 664],
  [678, 466],
  [320, 568],
]) {
  test(`nothing scrolls at ${width}x${height}, on any beat`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    const measure = async (what: string): Promise<void> => {
      problems.push(
        ...(await page.locator('.view.on .stage').evaluate((stage, label) => {
          const out: string[] = [];
          for (const e of [
            stage,
            ...stage.querySelectorAll<HTMLElement>(
              '.step.on, .step.on .step-fig, .step.on .step-text, .step.on .fig, .step.on .fig-main, .step.on .story-stage',
            ),
          ]) {
            if (!e.checkVisibility()) continue;
            if (e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 3)
              out.push(`${label}: ${e.className} is ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
          }
          const drawing = stage.querySelector('.step.on .story-stage');
          if (drawing?.checkVisibility()) {
            const box = drawing.getBoundingClientRect();
            for (const e of drawing.querySelectorAll('.bpe-tile, .bpe-join, .bpe-times, .bpe-count, .bpe-slot')) {
              const b = e.getBoundingClientRect();
              if (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1)
                out.push(`${label}: ${e.className} pokes out of the drawing`);
            }
          }
          return out;
        }, what)),
      );
    };
    let screen = 0;
    await walk(page, 'bpe', async () => {
      screen++;
      await measure(`screen ${screen}`);
      const story = page.locator('.view.on .step.on .story-fig');
      if (!(await story.isVisible())) return;
      for (let i = 1; i < 5; i++) {
        await next(story).click();
        await measure(`screen ${screen}, beat ${i + 1}`);
      }
    });
    expect(problems).toEqual([]);
  });
}

test('works a weighted tally, retallies after joining, and keeps the pair at a new depth', async ({ page }) => {
  const host = await figure(page, 'tally');
  const pair = (name: string) => host.getByRole('button', { name, exact: true });
  await expect(host.getByText('c + a · 10 hits across copies')).toBeVisible();
  await pair('a + t').click();
  await expect(host.getByText('a + t · 8 hits across copies')).toBeVisible();
  await pair('Join c + a').click();
  await expect(host.getByText('a + t · 0 hits across copies')).toBeVisible();
  await pair('ca + t').click();
  await depth(page, 3);
  await expect(pair('ca + t')).toHaveAttribute('aria-pressed', 'true');
  await expect(host.getByText('C(a, b) = 5 + 3 + 0 + 0 = 8')).toBeVisible();
  await pair('a + a').click();
  await expect(host.getByText('a + a · 2 hits across copies')).toBeVisible();
  await expect(host.getByText('Slots 2–3')).toBeVisible();
});

test('the gentle figure counts the training text getting shorter', async ({ page }) => {
  const host = await figure(page, 'budget');
  await expect(host.locator('.fig-side strong')).toHaveText('47 tiles in the training text');
  await host.getByRole('slider', { name: 'Joins made' }).press('End');
  await expect(host.locator('.fig-side strong')).toHaveText('24 tiles in the training text');
});
