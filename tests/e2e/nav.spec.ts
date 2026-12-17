/**
 * Moving through a lesson: buttons, keys, swipes, the browser's own Back, addresses, resuming,
 * and what a reader without JavaScript or without motion gets.
 */
import { expect, test, type Page } from '@playwright/test';
import { course, open, press, screenKey, settle, url } from './walk';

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
  await nextStep(page);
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
  await page.locator(`#${id} .deeper a[href="#${first}"]`).click();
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

test.describe('the three depths', () => {
  const id = 'choose';
  const choose = async (page: Page, depth: 1 | 2 | 3): Promise<void> => {
    await page.locator('.view.on .pg-depth').click();
    await page.locator(`#depth [data-depth="${depth}"]`).click();
    await expect(page.locator('#depth')).toBeHidden();
  };
  /** the numbers of the steps of a page whose level passes `keep` */
  const numbers = (page: Page, keep: (level: number) => boolean): Promise<number[]> =>
    page
      .locator('.view.on .step')
      .evaluateAll((els) => els.map((e) => [Number(e.getAttribute('data-step')), Number(e.getAttribute('data-level'))]))
      .then((all) => all.filter(([, lv]) => keep(lv)).map(([n]) => n));
  /** press Continue from the first step to the check, and return the steps that were shown */
  const walkPath = async (page: Page, page_id: string): Promise<number[]> => {
    await open(page, `${page_id}/1`);
    const seen: number[] = [];
    for (let k = 0; k < 80; k++) {
      const step = page.locator('.view.on .step.on');
      const n = Number(await step.getAttribute('data-step'));
      if (seen.at(-1) !== n) seen.push(n);
      if ((await step.getAttribute('data-kind')) === 'check') break;
      await press(page, 'next');
    }
    return seen;
  };

  test('at Idea, the default, Continue walks the lesson itself', async ({ page }) => {
    await open(page, id);
    await expect(page.locator(`#${id} .pg-depth`)).toHaveAccessibleName('Depth: Idea');
    expect(await walkPath(page, id)).toEqual(await numbers(page, (lv) => lv === 1));
  });

  test('at Closer, Continue from “In one line” opens the gentle steps and reaches the check without an advanced step', async ({ page }) => {
    await open(page, id);
    await choose(page, 2);
    const take = Number(await page.locator(`#${id} .step[data-kind="take"]`).getAttribute('data-step'));
    await open(page, `${id}/${take}`);
    await press(page, 'next');
    await expect(page.locator(`#${id} .step.on .opt`)).toHaveText('Closer · The maths, gently');
    const path = await walkPath(page, id);
    expect(path).toEqual(await numbers(page, (lv) => lv <= 2));
    expect(path.length).toBeLessThan(await page.locator(`#${id} .step`).count());
  });

  test('at In full, Continue passes every step in order', async ({ page }) => {
    await open(page, id);
    await choose(page, 3);
    expect(await walkPath(page, id)).toEqual(await numbers(page, () => true));
  });

  test('changing the depth keeps the reader on the step, redraws the marks and says so', async ({ page }) => {
    await open(page, `${id}/2`);
    const all = await page.locator(`#${id} .step`).count();
    const main = (await numbers(page, (lv) => lv === 1)).length;
    await expect(page.locator(`#${id} .pg-pos i`)).toHaveCount(main);
    await choose(page, 3);
    expect(await screenKey(page)).toBe(`#${id}/2 text`);
    await expect(page.locator(`#${id} .pg-pos i`)).toHaveCount(all);
    await expect(page.locator(`#${id} .pg-n`)).toHaveText(`Depth: In full. Step 2 of ${all}`);
    await choose(page, 1);
    await expect(page.locator(`#${id} .pg-pos i`)).toHaveCount(main);
  });

  test('Back from the first step of a section above the depth returns to “In one line”', async ({ page }) => {
    await open(page, id);
    await choose(page, 2);
    const take = await page.locator(`#${id} .step[data-kind="take"]`).getAttribute('data-step');
    const first = await page.locator(`#${id} .step[data-deep]`).first().getAttribute('data-step');
    await open(page, `${id}/${first}`);
    await expect(page.locator(`#${id} .step.on .opt`)).toHaveText('In full · The maths, in full');
    await expect(page.locator(`#${id} .pg-n`)).toHaveText('Optional step');
    await press(page, 'back');
    expect(await screenKey(page)).toBe(`#${id}/${take} text`);
  });

  test('the up and down arrows move between the three choices, and Escape closes', async ({ page }) => {
    await open(page, id);
    await page.locator(`#${id} .pg-depth`).click();
    await expect(page.locator('#depth [data-depth="1"]')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#depth [data-depth="2"]')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#depth [data-depth="3"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#depth')).toBeHidden();
    expect(await screenKey(page)).toBe(`#${id}/1 text`);
  });

  test('the choice survives a reload, and holds on another lesson and on a paper', async ({ page }) => {
    await open(page, id);
    await choose(page, 3);
    await page.reload();
    await settle(page);
    await expect(page.locator(`#${id} .pg-depth`)).toHaveAccessibleName('Depth: In full');
    for (const other of [L, ...course.papers.slice(0, 1).map((p) => p.id)]) {
      await open(page, other);
      await expect(page.locator(`#${other} .pg-depth`)).toHaveAccessibleName('Depth: In full');
      await expect(page.locator(`#${other} .pg-pos i`)).toHaveCount(await page.locator(`#${other} .step`).count());
    }
  });

  test('a link opens the same step at every depth', async ({ page }) => {
    await open(page, id);
    const deep = await page.locator(`#${id} .step[data-deep]`).first().getAttribute('data-step');
    for (const depth of [1, 2, 3] as const) {
      await choose(page, depth);
      await page.goto('about:blank');
      await open(page, `${id}/${deep}`);
      expect(await screenKey(page)).toBe(`#${id}/${deep} text`);
      await expect(page.locator(`#${id} .pg-depth`)).toHaveAttribute('data-depth', String(depth));
    }
  });

  test('on a paper at Idea, “What it left open” is on the path', async ({ page }) => {
    const paper = course.papers[0];
    test.skip(!paper, 'no papers');
    await open(page, paper.id);
    const left = page.locator(`#${paper.id} .step:has(.opt:text-is("What it left open"))`);
    expect(await left.count()).toBeGreaterThan(0);
    for (const s of await left.all()) await expect(s).toHaveAttribute('data-level', '1');
  });

  test('a first visit waits for a choice and keeps a direct link', async ({ page }) => {
    await page.goto(url(`${id}/2`));
    const welcome = page.getByRole('dialog', { name: 'How far would you like to go?' });
    await expect(welcome).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('llm-depth'))).toBeNull();
    await welcome.getByRole('button', { name: /Closer/ }).click();
    await expect(welcome).toBeHidden();
    await expect(page.locator(`#${id} .pg-depth`)).toHaveAccessibleName('Depth: Closer');
    expect(await screenKey(page)).toBe(`#${id}/2 text`);
    await page.reload();
    await settle(page);
    await expect(welcome).toBeHidden();
  });

  test('Escape starts at Idea', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#depth-welcome')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#depth-welcome')).toBeHidden();
    await expect(page.locator('#home .pg-depth')).toHaveAccessibleName('Depth: Idea');
    await expect(page.locator('#home .step.on')).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('llm-depth'))).toBe('1');
  });

  test('the choice follows navigation when persistent storage is blocked', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage is blocked', 'SecurityError');
        },
      });
    });
    await page.goto('/');
    await page
      .locator('#depth-welcome')
      .getByRole('button', { name: /Closer/ })
      .click();
    await page.goto(url(id));
    await settle(page);
    await expect(page.locator('#depth-welcome')).toBeHidden();
    await expect(page.locator('.pg-depth')).toHaveAccessibleName('Depth: Closer');
  });

  test('the start page keeps the edited sentence when depth changes', async ({ page }) => {
    await open(page, 'home');
    await page.locator('.demo').getByRole('button', { name: 'Change the word cat' }).click();
    const input = page.locator('.demo').getByRole('button', { name: 'Change the word dog' });
    const guess = await page.locator('.demo-summary strong').textContent();
    await expect(input).toBeFocused();
    await choose(page, 2);
    await expect(input).toBeVisible();
    await expect(page.locator('.demo .bar-row')).toHaveCount(2);
    await expect(page.locator('.demo-summary strong')).toHaveText(guess!);
    await choose(page, 3);
    await expect(page.locator('.demo-calc')).toBeVisible();
    await expect(input).toBeVisible();
    await expect(page.locator('.demo-summary strong')).toHaveText(guess!);
    if (course.papersPage) {
      await open(page, 'papers');
      await expect(page.locator('#papers .pg-depth')).toHaveAccessibleName('Depth: In full');
    }
  });

  test('at In full the compact counter fits next to Continue on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page, L);
    await choose(page, 3);
    await open(page, `${L}/2`);
    const counter = page.locator(`#${L} .pg-count`);
    await expect(counter).toBeVisible();
    await expect(counter).toHaveText(/^2\/\d+$/);
    const [count, next] = await Promise.all([counter.boundingBox(), page.locator(`#${L} .pg-next`).boundingBox()]);
    expect(count!.x + count!.width).toBeLessThanOrEqual(next!.x);
  });
});

test.describe('the lesson list', () => {
  const tab = (page: Page, name: string) => page.locator('#toc').getByRole('tab', { name });

  test('opens on the track of the lesson that is open', async ({ page }) => {
    await open(page, L);
    await page.locator('#menu-btn').click();
    await expect(tab(page, 'Foundations')).toHaveAttribute('aria-selected', 'true');
    await open(page, course.lessons.at(-1)!.id);
    await page.locator('#menu-btn').click();
    await expect(tab(page, 'Scientist')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(`#toc a[data-id="${course.lessons.at(-1)!.id}"]`)).toBeVisible();
  });

  test('on the start page it opens on the track of the lesson that is up next', async ({ page }) => {
    const first = course.lessons.filter((l) => !course.meta.parts[l.part].track);
    await page.addInitScript(
      (done) => localStorage.setItem('llmj2', done),
      JSON.stringify({ done: Object.fromEntries(first.map((l) => [l.id, 1])), last: '' }),
    );
    await open(page, 'home');
    await page.locator('#menu-btn').click();
    await expect(tab(page, 'Scientist')).toHaveAttribute('aria-selected', 'true');
  });

  test('the left and right arrows move between contents tabs', async ({ page }) => {
    await open(page, L);
    await page.locator('#menu-btn').click();
    await tab(page, 'Foundations').focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, 'Scientist')).toBeFocused();
    await expect(tab(page, 'Scientist')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(tab(page, 'Foundations')).toHaveAttribute('aria-selected', 'true');
    expect(await screenKey(page)).toBe(`#${L}/1 text`);
  });

  test('a lesson that builds on others says so on its first screen', async ({ page }) => {
    const l = course.lessons.find((x) => x.needs.length)!;
    await open(page, l.id);
    for (const id of l.needs) await expect(page.locator(`#${l.id} .needs a[href="../../lessons/${id}/"]`)).toBeVisible();
  });
});

test('the last Continue opens the next lesson, the first Back the previous one', async ({ page }) => {
  const i = course.lessons.findIndex((l) => l.id === L);
  const after = course.lessons[i + 1];
  await open(page, L);
  await expect(page.locator(`#${L} .pg-back`)).toHaveAttribute('href', `../../lessons/${course.lessons[i - 1].id}/`);
  const last = await page.locator(`#${L}`).getAttribute('data-steps');
  await open(page, `${L}/${last}`);
  await expect(page.locator(`#${L} .pg-next`)).toHaveText(`Next: ${after.title}`);
  await press(page, 'next');
  expect(await screenKey(page)).toBe(`#${after.id}/1 text`);

  const end = course.lessons[course.lessons.length - 1];
  await open(page, end.id);
  await open(page, `${end.id}/${await page.locator(`#${end.id}`).getAttribute('data-steps')}`);
  await expect(page.locator(`#${end.id} .pg-next`)).toHaveAttribute('href', course.papersPage ? '../../papers/' : '../../');
  await expect(page.locator(`#${end.id} .pg-next`)).toHaveText(course.papersPage ? 'Next: papers, explained' : 'Back to the start');
});

test('an address from before every lesson had its own page still leads to the lesson and the step', async ({ page }) => {
  // on the start page, where every old address pointed
  await page.goto(`/#${L}/3`);
  await expect.poll(() => screenKey(page)).toBe(`#${L}/3 text`);
  expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe(url(`${L}/3`));
  await page.goto('about:blank');
  await page.goto(`/#${L}`);
  await expect.poll(() => screenKey(page)).toBe(`#${L}/1 text`);
  // on another lesson's page, as a link inside a figure would be
  const other = course.lessons.find((l) => l.id !== L)!;
  await open(page, other.id);
  await page.evaluate((to) => (location.hash = to), `${L}/2`);
  await expect.poll(() => screenKey(page)).toBe(`#${L}/2 text`);
  // on its own page it is only a step change
  await page.evaluate((to) => (location.hash = to), `${L}/4`);
  await expect.poll(() => screenKey(page)).toBe(`#${L}/4 text`);
  expect(new URL(page.url()).hash).toBe('#4');
  // anything else in the address is left alone
  await page.goto('/#main');
  await settle(page);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('progress made on one page shows on every other page', async ({ page }) => {
  const first = course.lessons[0];
  await open(page, first.id);
  await open(page, `${first.id}/${await page.locator(`#${first.id}`).getAttribute('data-steps')}`);
  await page
    .locator(`#${first.id} .check .co button`)
    .nth((first.check?.answer ?? 1) - 1)
    .click();
  await open(page, course.lessons[2].id);
  await page.locator('#menu-btn').click();
  await expect(page.locator(`#toc a[data-id="${first.id}"]`)).toHaveClass(/done/);
  await expect(page.locator(`#toc a[data-id="${course.lessons[2].id}"]`)).toHaveAttribute('aria-current', 'page');
});

test('a source chip opens the cited evidence inside the screen, and Escape closes it', async ({ page }) => {
  const paper = course.papers[0];
  test.skip(!paper, 'no papers');
  await open(page, paper.id);
  const chip = page.locator('.view.on .step.on .src').first();
  const name = ((await chip.getAttribute('popovertarget')) ?? '').replace(/^src-/, '');
  const src = paper.sources[name];
  await expect(chip).toHaveAccessibleName(src.where);
  await chip.click();

  const pop = page.locator(`#src-${name}`);
  await expect(pop).toBeVisible();
  await expect(pop).toContainText(src.where);
  await expect(pop).toContainText(src.quote ?? src.summary!);
  await expect(pop).toHaveAccessibleName(new RegExp(src.summary ? 'Paraphrase' : 'Quotation'));
  await expect(pop.locator('a')).toHaveAttribute('href', src.url ?? paper.paper.url);
  await expect(pop.locator('blockquote')).toHaveCount(src.quote ? 1 : 0);
  // a named dialog that takes the focus, so a screen reader reads it out
  await expect(pop).toHaveRole('dialog');
  await expect(pop).toHaveAccessibleDescription(src.quote ?? src.summary!);
  await expect(pop.getByRole('button', { name: 'Close' })).toBeFocused();
  const box = (await pop.boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);

  await page.keyboard.press('Escape');
  await expect(pop).toBeHidden();
  await expect(chip).toBeFocused();
});

test.describe('the top bar and the papers', () => {
  test.skip(!course.papersPage || !course.papers.length, 'no papers');
  const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name });

  test('the Papers tab opens the list, and is the current one there', async ({ page }) => {
    await open(page, L);
    await expect(tab(page, 'Course')).toHaveAttribute('aria-current', 'true');
    await tab(page, 'Papers').click();
    await page.locator('#papers.on').waitFor();
    expect(new URL(page.url()).pathname).toBe('/papers/');
    await expect(tab(page, 'Papers')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#menu-btn')).toBeVisible();
    for (const sel of ['#bar-mid', '#segs']) await expect(page.locator(sel)).toBeHidden();
  });

  test('from a paper, the Course tab opens the start page', async ({ page }) => {
    await open(page, course.papers[0].id);
    await expect(page.locator('#menu-btn')).toBeVisible();
    for (const sel of ['#bar-mid', '#segs']) await expect(page.locator(sel)).toBeHidden();
    await tab(page, 'Course').click();
    await page.locator('#home.on').waitFor();
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('contents opens on Papers and restores focus after Escape', async ({ page }) => {
    for (const p of course.papers) {
      await open(page, p.id);
      const menu = page.getByRole('button', { name: 'Contents' });
      await menu.click();
      const contents = page.getByRole('dialog', { name: 'Contents' });
      await expect(contents.getByRole('tab', { name: 'Papers' })).toHaveAttribute('aria-selected', 'true');
      await expect(contents.locator(`a[data-id="papers/${p.id}"]`)).toHaveAttribute('aria-current', 'page');
      await page.keyboard.press('PageDown');
      expect(await screenKey(page)).toBe(`#${p.id}/1 text`);
      await page.keyboard.press('Escape');
      await expect(menu).toBeFocused();
    }
  });

  test('a reader can go straight from a lesson to any paper', async ({ page }) => {
    await open(page, L);
    await page.getByRole('button', { name: 'Contents' }).click();
    const contents = page.getByRole('dialog', { name: 'Contents' });
    await contents.getByRole('tab', { name: 'Papers' }).click();
    const links = contents.locator('a[data-id^="papers/"]');
    await expect(links).toHaveCount(course.papers.length);
    await links.last().click();
    await expect(page.locator(`#${course.papers.at(-1)!.id}.on`)).toBeVisible();
  });

  test('a part named on a paper’s first screen opens that part', async ({ page }) => {
    const id = course.papers[0].id;
    await open(page, id);
    const link = page.locator(`#${id} .map a`, { hasText: 'see it work' });
    const to = await link.getAttribute('href');
    await link.click();
    await expect.poll(() => screenKey(page)).toBe(`#${id}/${to!.slice(1)} text`);
    await expect(page.locator(`#${id} .step.on .opt`)).toHaveText('See it work');
    expect(new URL(page.url()).hash).toBe(to);
  });

  test('the bar fits a 360px phone and other narrow widths', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await open(page, L);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [360, 320, 350, 380, 390, 410, 520]) {
      await page.setViewportSize({ width, height: 640 });
      const over = await page.locator('.bar').evaluate((bar) => ({
        scroll: bar.scrollWidth - bar.clientWidth,
        menu:
          document.querySelector('#menu-btn')!.getBoundingClientRect().right -
          (bar.getBoundingClientRect().right - parseFloat(getComputedStyle(bar).paddingRight)),
      }));
      expect(over.scroll, `${width}px`).toBeLessThanOrEqual(0);
      expect(over.menu, `${width}px`).toBeLessThanOrEqual(0.5);
    }

    await page.setViewportSize({ width: 320, height: 640 });
    await tab(page, 'Course').click({ trial: true });
    await tab(page, 'Papers').click({ trial: true });
    await page.locator('#theme-btn').click({ trial: true });
    await page.getByRole('button', { name: 'Contents' }).click();
    await expect(page.getByRole('dialog', { name: 'Contents' })).toBeVisible();
  });
});

test('a step number past the end shows the last step', async ({ page }) => {
  await open(page, L);
  await page.goto(url(`${L}/999`));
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
  const twoFaces = await page
    .locator(`#${L} .step.on`)
    .evaluate((step) => getComputedStyle(step).getPropertyValue('--faces').trim() === '2');
  if (twoFaces) await moves('ArrowRight', `#${L}/1 fig`);
  await moves('ArrowRight', `#${L}/2 text`);
  await moves('ArrowLeft', `#${L}/1 text`);
  if (twoFaces) await moves('PageDown', `#${L}/1 fig`);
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
  expect(new URL(page.url()).hash).toBe('#3');
  await page.goBack();
  await expect.poll(() => screenKey(page)).toBe(`#${L}/2 text`);
  expect(new URL(page.url()).hash).toBe('#2');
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
    const twoFaces = await page
      .locator(`#${L} .step.on`)
      .evaluate((step) => getComputedStyle(step).getPropertyValue('--faces').trim() === '2');
    if (twoFaces) {
      await swipe(page, -200, 10);
      await expect.poll(() => screenKey(page)).toBe(`#${L}/1 fig`);
      await settle(page);
    }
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

  test('the start page lists every lesson and the papers as links', async ({ page }) => {
    await page.goto('/');
    for (const l of course.lessons) await expect(page.locator(`.noscript-list a[href="./lessons/${l.id}/"]`)).toBeVisible();
    if (course.papersPage) await expect(page.locator('.noscript-next a[href="./papers/"]')).toBeVisible();
  });

  test('a lesson is one long article with all its words, and a link to the next one', async ({ page }) => {
    await page.goto(url(L));
    const res = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll('[data-b]:not([data-fig]):not([data-quiz])')];
      return {
        blocks: blocks.length,
        hidden: blocks.filter((e) => !e.checkVisibility() || !e.getBoundingClientRect().height).map((e) => e.getAttribute('data-b')),
        tall: document.scrollingElement!.scrollHeight > innerHeight,
      };
    });
    expect(res.blocks).toBeGreaterThan(8);
    expect(res.hidden).toEqual([]);
    expect(res.tall, 'the page scrolls').toBe(true);
    await expect(page.locator(`#${L} h1`)).toBeVisible();
    await expect(page.locator(`#${L} .pager`)).toBeHidden();
    const after = course.lessons[course.lessons.findIndex((l) => l.id === L) + 1];
    await expect(page.locator(`#${L} .noscript-next a`)).toHaveAttribute('href', `../../lessons/${after.id}/`);
  });

  test('there is no depth button, and every deeper section is in the article under its label', async ({ page }) => {
    await page.goto(url('choose'));
    await expect(page.locator('#choose .pg-depth')).toBeHidden();
    await expect(page.locator('#depth')).toBeHidden();
    for (const label of ['Closer · The maths, gently', 'In full · The maths, in full', 'Closer · In real LLMs'])
      await expect(page.locator('#choose .opt', { hasText: label }).first()).toBeVisible();
  });

  test('both tabs are links on a lesson and on a paper', async ({ page }) => {
    for (const id of [L, ...course.papers.slice(0, 1).map((p) => p.id)]) {
      await page.goto(url(id));
      for (const name of ['Course', 'Papers']) await expect(page.locator('.tabs').getByRole('link', { name })).toBeVisible();
    }
  });

  test('each shelf page can be opened with JavaScript disabled', async ({ page }) => {
    test.skip(!course.papersPage);
    await page.goto('/papers/');
    const radios = page.locator('input[name="shelf"]');
    for (let i = 0; i < (await radios.count()); i++) {
      const radio = radios.nth(i);
      await page.locator(`label[for="${await radio.getAttribute('id')}"]`).click();
      await expect(radio).toBeChecked();
      await expect(page.locator('.shelf-page:visible')).toHaveCount(1);
    }
    await expect(page.locator('.plist a')).toHaveCount(course.papers.length);
  });

  test('a paper is one long article with all its words', async ({ page }) => {
    for (const p of course.papers) {
      await page.goto(url(p.id));
      const blocks = page.locator(`#${p.id} [data-b]:not([data-fig])`);
      expect(await blocks.count()).toBeGreaterThan(8);
      for (const b of await blocks.all()) await expect(b).toBeVisible();
    }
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
