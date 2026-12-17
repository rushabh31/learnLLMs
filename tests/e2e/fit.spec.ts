/**
 * The document stays fixed. Home can scroll vertically within its stage. Every screen of every
 * page is measured at every size in playwright.config.ts, before and after its controls are used.
 *
 * FIT_FIGS=0 leaves the figures themselves out (the walk still passes through them).
 */
import { expect, test, type Page } from '@playwright/test';
import { trackOf } from '../../src/content/load';
import { course, exercise, FIGS, open, pages, press, screenKey, settle, single, walk } from './walk';

/** Figures allowed to scroll inside their tray, as `lesson/figure`, and only on this project. Keep it short; the test fails above 4. */
const SCROLL_OK: Record<string, string[]> = { 'duo-folded-sideways': [] };

interface Screen {
  problems: string[];
  /** data-b of every block that is on this screen */
  seen: string[];
}

/** Runs in the page: everything that is wrong with the screen as it is now. */
function checkScreen({ figs, scrollOk }: { figs: boolean; scrollOk: string[] }): Screen {
  const problems: string[] = [];
  const view = document.querySelector<HTMLElement>('.view.on')!;
  const stage = view.querySelector<HTMLElement>('.stage')!;
  const step = stage.querySelector<HTMLElement>('.step.on')!;
  const bar = document.querySelector<HTMLElement>('.bar')!;
  const pager = view.querySelector<HTMLElement>('.pager');
  const home = view.id === 'home';
  const name = (e: Element): string => {
    const cls = e.getAttribute('class');
    const text = (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return e.tagName.toLowerCase() + (cls ? '.' + cls.trim().split(/\s+/).join('.') : '') + (text ? ` "${text}"` : '');
  };
  const shown = (e: Element): boolean => e.checkVisibility();

  const pane = home ? null : step.querySelector<HTMLElement>(':scope > .step-fig');
  const skip = !figs && pane && shown(pane) ? pane : null;
  const judged = (e: Element): boolean => !skip?.contains(e);

  const cs = getComputedStyle(stage);
  const r = stage.getBoundingClientRect();
  const S = {
    left: r.left + parseFloat(cs.paddingLeft),
    right: r.right - parseFloat(cs.paddingRight),
    top: r.top + parseFloat(cs.paddingTop),
    bottom: r.bottom - parseFloat(cs.paddingBottom),
  };
  // Measure all home content in the stage's scroll coordinates. Leave the window bounds for the bar and pager unchanged.
  const scrollHome = home && /auto|scroll/.test(cs.overflowY);
  const top = S.top - (scrollHome ? stage.scrollTop : 0);
  const bottom = S.bottom + (scrollHome ? stage.scrollHeight - stage.clientHeight - stage.scrollTop : 0);
  const inside = (b: DOMRect): boolean => b.left >= S.left - 1 && b.right <= S.right + 1 && b.top >= top - 1 && b.bottom <= bottom + 1;

  // a listed figure may scroll inside its tray; everything else stays strict
  let scroller: HTMLElement | null = null;
  const fig = pane?.querySelector<HTMLElement>('[data-fig]');
  if (fig && shown(fig) && scrollOk.includes(`${view.id}/${fig.dataset.fig}`)) {
    scroller = fig.querySelector<HTMLElement>('.fig-main');
  }
  const scrolledAway = (e: Element): boolean => !!scroller && e !== scroller && scroller.contains(e);

  // 1. the document
  const doc = document.scrollingElement!;
  if (doc.scrollHeight > innerHeight) problems.push(`document is ${doc.scrollHeight}px tall in a ${innerHeight}px window`);
  if (doc.scrollWidth > innerWidth) problems.push(`document is ${doc.scrollWidth}px wide in a ${innerWidth}px window`);
  if (scrollY !== 0) problems.push(`document is scrolled to ${scrollY}`);

  // 2. geometry
  const content = 'button, a, input, svg, canvas, img, [data-b]';
  for (const e of step.querySelectorAll('*')) {
    if (!shown(e) || !judged(e) || scrolledAway(e)) continue;
    const hasText = [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== '');
    if (!hasText && !e.matches(content)) continue;
    const b = e.getBoundingClientRect();
    if (!b.width && !b.height) continue;
    if (!inside(b)) {
      problems.push(
        `outside the stage: ${name(e)} [${Math.round(b.left)},${Math.round(b.top)} to ${Math.round(b.right)},${Math.round(b.bottom)}], stage [${Math.round(S.left)},${Math.round(top)} to ${Math.round(S.right)},${Math.round(bottom)}]`,
      );
    }
  }
  for (const e of [bar, pager]) {
    if (!e) continue;
    const b = e.getBoundingClientRect();
    if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
      problems.push(`outside the window: ${name(e)}`);
    if (b.top < S.bottom - 1 && b.bottom > S.top + 1) problems.push(`overlaps the stage: ${name(e)}`);
  }

  // 3. nothing overflows its box, whether that box scrolls, clips or spills
  if (document.querySelectorAll('[data-clip-ok]').length > 1) problems.push('more than one data-clip-ok in the course');
  for (const root of [view, bar]) {
    for (const e of [root, ...root.querySelectorAll('*')]) {
      if (!(e instanceof HTMLElement) || e instanceof HTMLInputElement || !shown(e) || !judged(e)) continue;
      if (e.hasAttribute('data-clip-ok') || e === scroller || scrolledAway(e)) continue;
      // while a figure is left out, the boxes around it cannot be judged either
      if (skip && e !== skip && e.contains(skip)) continue;
      const s = getComputedStyle(e);
      if (s.display === 'inline' || s.display === 'contents') continue;
      const slack = s.overflowX === 'visible' && s.overflowY === 'visible' ? 3 : 1;
      if (!(scrollHome && e === stage) && e.scrollHeight > e.clientHeight + slack)
        problems.push(`too tall by ${e.scrollHeight - e.clientHeight}px: ${name(e)}`);
      if (e.scrollWidth > e.clientWidth + slack) problems.push(`too wide by ${e.scrollWidth - e.clientWidth}px: ${name(e)}`);
    }
  }
  if (scroller) {
    for (const e of view.querySelectorAll<HTMLElement>('*')) {
      if (e !== scroller && shown(e) && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1)
        problems.push(`a second scroller beside the allowed one: ${name(e)}`);
    }
    const was = scroller.scrollTop;
    scroller.scrollTop = scroller.scrollHeight;
    const last = [...scroller.children].filter(shown).at(-1);
    if (last && !inside(last.getBoundingClientRect())) problems.push(`scrolling to the end does not bring ${name(last)} into the stage`);
    scroller.scrollTop = was;
  }

  // 3b. nothing inside a figure is hidden to make it fit
  if (figs && !home) {
    for (const f of step.querySelectorAll('.fig')) {
      if (!shown(f)) continue;
      for (const e of f.querySelectorAll('*')) {
        if (e.closest('[hidden], [data-clip-ok]') || e.matches('defs, defs *, title, desc')) continue;
        const panel = e.closest('.panel');
        if (panel && !panel.classList.contains('on') && getComputedStyle(panel).display === 'none') continue;
        const s = getComputedStyle(e);
        if (s.display === 'none') {
          const allowed =
            e.matches('.fig-side:empty, .fig-say:empty') ||
            (e.matches('.panels > .seg') && [...e.parentElement!.querySelectorAll(':scope > .panel')].every(shown));
          if (!allowed) problems.push(`hidden with display: none: ${name(e)}`);
          continue;
        }
        if (!shown(e)) continue;
        if (s.visibility === 'hidden') problems.push(`hidden with visibility: ${name(e)}`);
        if (s.clipPath !== 'none') problems.push(`clip-path: ${name(e)}`);
        if (s.maxHeight !== 'none' && /hidden|clip/.test(s.overflowY)) problems.push(`max-height with overflow hidden: ${name(e)}`);
        if (parseFloat(s.fontSize) === 0) problems.push(`font-size 0: ${name(e)}`);
      }
    }
  }

  // 4. floors: no shrinking to fit, readable text, touchable controls
  for (const e of [stage, ...stage.querySelectorAll('*')]) {
    if (!(e instanceof HTMLElement) || !shown(e) || !judged(e)) continue;
    const s = getComputedStyle(e);
    if (s.transform !== 'none') {
      const m = new DOMMatrix(s.transform);
      if (Math.abs(Math.hypot(m.a, m.b) - 1) > 0.01 || Math.abs(Math.hypot(m.c, m.d) - 1) > 0.01) problems.push(`scaled: ${name(e)}`);
    }
    if (s.scale !== 'none' && s.scale !== '1') problems.push(`scaled: ${name(e)}`);
    if (s.zoom !== '1') problems.push(`zoomed: ${name(e)}`);
  }
  for (const root of [step, pager]) {
    if (!root) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const e = n.parentElement;
      if (!e || !n.textContent!.trim() || !shown(e) || !judged(e)) continue;
      if (e instanceof SVGElement) {
        const h = e.getBoundingClientRect().height;
        if (h > 0 && h < 9) problems.push(`svg text ${h.toFixed(1)}px tall: ${name(e)}`);
      } else if (parseFloat(getComputedStyle(e).fontSize) < 11) problems.push(`text at ${getComputedStyle(e).fontSize}: ${name(e)}`);
    }
    for (const e of root.querySelectorAll('button, a[href], input, summary')) {
      if (!shown(e) || !judged(e) || e.matches(':disabled') || getComputedStyle(e).visibility === 'hidden') continue;
      const b = e.getBoundingClientRect();
      if (b.height < 27.5 || b.width < 23.5) problems.push(`small target ${Math.round(b.width)}x${Math.round(b.height)}: ${name(e)}`);
    }
  }

  // 4b. words keep clear of the edge of the box drawn around them: a card, a chip, a button, a highlighted row.
  // Sideways the floor is 3.5px (the tightest inline tile in the course has 4px), or 2px in a tile or grid cell
  // under 48px wide, which holds a few characters at a fixed size. Up and down the words may not poke out by
  // 2px or more (a font's own box is a little taller than a tight line). Not judged: text cut off on purpose
  // ([data-clip-ok]), text for screen readers only, SVG text, and a highlighter band painted as a background
  // image, which hugs its words by design.
  const alpha = (c: string): number => {
    if (c === 'transparent') return 0;
    const m = /[,/]\s*([\d.]+)(%?)\s*\)$/.exec(c);
    return m && (c.startsWith('rgba') || c.includes('/')) ? Number(m[1]) / (m[2] ? 100 : 1) : 1;
  };
  const fillOf = (e: Element | null): string => {
    for (; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor;
      if (alpha(c) > 0.05) return c;
    }
    return '';
  };
  /** The inner edge of the box drawn by `e`, or null when `e` draws no box of its own. */
  const drawnBox = (e: Element): DOMRect | null => {
    const s = getComputedStyle(e);
    const w = (['Top', 'Right', 'Bottom', 'Left'] as const).map((side) =>
      s[`border${side}Style`] !== 'none' && alpha(s[`border${side}Color`]) > 0.05 ? parseFloat(s[`border${side}Width`]) : 0,
    );
    const outlined = w.filter((x) => x > 0).length >= 3;
    const filled = alpha(s.backgroundColor) > 0.05 && s.backgroundColor !== fillOf(e.parentElement);
    if (!outlined && !filled) return null;
    const b = e.getBoundingClientRect();
    return new DOMRect(b.left + w[3], b.top + w[0], b.width - w[1] - w[3], b.height - w[0] - w[2]);
  };
  const tight = new Set<string>();
  for (const root of [step, pager, bar]) {
    if (!root) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const e = n.parentElement;
      if (!e || !n.textContent!.trim() || e instanceof SVGElement || !shown(e) || !judged(e) || scrolledAway(e)) continue;
      if (e.closest('[data-clip-ok], .sr') || getComputedStyle(e).visibility === 'hidden') continue;
      let holder: Element | null = e;
      let box: DOMRect | null = null;
      for (; holder && holder !== root.parentElement; holder = holder.parentElement) if ((box = drawnBox(holder))) break;
      if (!holder || !box) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        const side = Math.min(r.left - box.left, box.right - r.right);
        const upDown = Math.min(r.top - box.top, box.bottom - r.bottom);
        if (side < (box.width < 48 ? 2 : 3.5) || upDown <= -2)
          tight.add(`words ${Math.max(0, Math.round(Math.min(side, upDown)))}px from the edge of their box: ${name(holder)}`);
      }
    }
  }
  problems.push(...tight);

  // 5. which blocks this screen shows
  const seen = [...step.querySelectorAll('[data-b]')]
    .filter((e) => shown(e) && (!judged(e) || scrolledAway(e) || inside(e.getBoundingClientRect())))
    .map((e) => e.getAttribute('data-b')!);
  return { problems, seen };
}

/** Measure the screen, and add what is wrong and what was seen to the running lists. */
function checker(page: Page, project: string): { problems: Set<string>; seen: Set<string>; check: (what?: string) => Promise<void> } {
  const problems = new Set<string>();
  const seen = new Set<string>();
  return {
    problems,
    seen,
    check: async (what = '') => {
      const res = await page.evaluate(checkScreen, { figs: FIGS, scrollOk: SCROLL_OK[project] ?? [] });
      const at = (await screenKey(page)) + (what ? `, ${what}` : '');
      for (const p of res.problems) problems.add(`${at}: ${p}`);
      for (const b of res.seen) seen.add(b);
    },
  };
}

test('the scroll allowlist stays short', () => {
  expect(Object.keys(SCROLL_OK)).toEqual(['duo-folded-sideways']);
  expect(SCROLL_OK['duo-folded-sideways'].length).toBeLessThanOrEqual(4);
});

for (const id of pages) {
  test(`fit ${id}`, async ({ page }, info) => {
    test.setTimeout(FIGS ? 600_000 : 240_000);
    const { problems, seen, check } = checker(page, info.project.name);

    const main = await walk(page, id, async () => {
      await page.mouse.move(0, 0);
      await check();
      await exercise(page, id, FIGS || id === 'home', check);
    });

    if (id === 'papers') {
      for (const label of await page.locator('.shelf label').all()) {
        await label.click();
        await settle(page);
        await check();
        const [depth, choice] = await Promise.all([page.locator('#papers .pg-depth').boundingBox(), label.boundingBox()]);
        expect(
          depth!.x + depth!.width <= choice!.x || choice!.x + choice!.width <= depth!.x || depth!.y + depth!.height <= choice!.y,
          'depth control clears the shelf selector',
        ).toBe(true);
      }
    }

    expect([...problems]).toEqual([]);
    const all = await page.locator(`#${id} [data-b]`).evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('data-b')!))]);
    expect([...seen].sort(), 'every block is on some reachable screen').toEqual(all.sort());

    if (!single(id)) {
      expect(main).toBeGreaterThanOrEqual(2);
      await open(page, id);
      const first = await screenKey(page);
      await press(page, 'next');
      await press(page, 'back');
      expect(await screenKey(page)).toBe(first);
    }
  });
}

test('fit home: the lesson list and the About panel', async ({ page }) => {
  await open(page, 'home');

  const fits = async (selector: string): Promise<void> => {
    const box = await page.locator(selector).evaluate((e) => {
      const b = e.getBoundingClientRect();
      return {
        inside: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight,
        over: e.scrollHeight - e.clientHeight,
        across: e.scrollWidth - e.clientWidth,
      };
    });
    expect(box.inside, `${selector} is inside the window`).toBe(true);
    expect(box.across, `${selector} does not scroll horizontally`).toBeLessThanOrEqual(1);
    expect(box.over, `${selector} does not scroll`).toBeLessThanOrEqual(1);
  };

  for (const opener of [page.locator('#menu-btn'), page.locator('#home [data-open-toc]')]) {
    await opener.click();
    await settle(page);
    await expect(page.locator('#toc .toc-close')).toBeFocused();
    // one track at a time: every lesson of the chosen track is on screen
    const tabs = page.locator('#toc [role="tab"]');
    const tracks = [...new Set(course.lessons.map((l) => trackOf(course.meta, l.part)))];
    const paperTab = course.papers.length && course.papersPage ? 1 : 0;
    const count = tracks.length + paperTab;
    expect(await tabs.count()).toBe(count > 1 ? count : 0);
    for (const [k, track] of tracks.entries()) {
      if (count > 1) await tabs.nth(k).click();
      await fits('#toc');
      for (const l of course.lessons) {
        const row = page.locator(`#toc a[data-id="${l.id}"]`);
        if (trackOf(course.meta, l.part) === track) await expect(row).toBeInViewport({ ratio: 1 });
        else await expect(row).toBeHidden();
      }
    }
    if (paperTab) {
      await tabs.last().click();
      if (course.papers.length <= 4 && course.papersPage!.planned.length <= 3) {
        await fits('#toc');
        for (const row of await page.locator('#toc [data-papers] :is(.toc-papers a, .toc-planned li)').all())
          await expect(row).toBeInViewport({ ratio: 1 });
      }
      expect(await page.locator('#toc .toc-planned a').count()).toBe(0);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#toc')).toBeHidden();
    await expect(opener).toBeFocused();
  }

  await page.getByRole('button', { name: 'About' }).click();
  await fits('#about');
  await page.keyboard.press('Escape');
  await expect(page.locator('#about')).toBeHidden();

  // the same kind of panel, on a lesson: how deep to read
  await open(page, course.lessons[0].id);
  await page.locator('.view.on .pg-depth').click();
  await fits('#depth');
  await page.keyboard.press('Escape');
  await expect(page.locator('#depth')).toBeHidden();
});

test('fit home: with progress saved', async ({ page }, info) => {
  await page.addInitScript(
    (done) => localStorage.setItem('llmj2', done),
    JSON.stringify({ done: { [course.lessons[0].id]: 1 }, last: '' }),
  );
  await open(page, 'home');
  await expect(page.locator('#cta')).toContainText('Continue with lesson 2');
  const { problems, check } = checker(page, info.project.name);
  await check();
  expect([...problems]).toEqual([]);
});

test('home keeps the resume controls and the entire prediction reachable as the screen folds', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.setViewportSize({ width: 382, height: 541 });
  await page.addInitScript(
    (ids) => {
      localStorage.setItem('llm-depth', '3');
      localStorage.setItem('llmj2', JSON.stringify({ done: Object.fromEntries(ids.map((id) => [id, 1])) }));
    },
    course.lessons.slice(0, -1).map((lesson) => lesson.id),
  );
  await open(page, 'home');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('#cta')).toHaveText(`Continue with lesson ${course.lessons.length}`);
  const { problems, check } = checker(page, info.project.name);
  const stage = page.locator('#home > .stage');
  const depth = stage.locator('.pg-depth');
  const demo = stage.locator('.demo');
  await check('initial');
  expect([...problems]).toEqual([]);
  for (const word of ['cat', 'dog', 'sat']) await demo.getByRole('button', { name: 'Change the word ' + word }).click();

  for (const [level, name, last] of [
    [1, 'Idea', '.demo-summary'],
    [2, 'Closer', '.bar-row:last-child'],
    [3, 'In full', '.demo-calc span:last-child'],
  ] as const) {
    await depth.click();
    await page.locator(`#depth [data-depth="${level}"]`).click();
    await expect(depth).toHaveAccessibleName('Depth: ' + name);
    await expect(depth).toBeFocused();
    for (const [width, height] of [
      [320, 480],
      [380, 540],
      [390, 664],
      [466, 550],
      [678, 370],
      [626, 640],
      [890, 510],
      [382, 541],
    ]) {
      await page.setViewportSize({ width, height });
      await settle(page);
      await check(`${name} at ${width}×${height}`);
      expect([...problems]).toEqual([]);
      await stage.evaluate((el) => (el.scrollTop = 0));
      await expect(stage.locator('h1')).toBeInViewport({ ratio: 1 });
      const layout = await stage.evaluate((el) => {
        const buttons = el.querySelector('.cta-row')!.getBoundingClientRect();
        const model = el.querySelector('.demo')!.getBoundingClientRect();
        return buttons.bottom <= model.top || buttons.right <= model.left;
      });
      expect(layout, 'the prediction clears the resume controls').toBe(true);
      await stage.evaluate((el) => (el.scrollTop = el.scrollHeight));
      await expect(demo.locator(last)).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.bar')).toBeInViewport({ ratio: 1 });
    }
    await expect(demo.locator('.swap')).toHaveText(['bird', 'slept']);
  }
  await demo.getByRole('button', { name: 'Change the word slept' }).click();
  await check('ate');
  expect([...problems]).toEqual([]);
  for (const button of ['About', 'Lessons']) {
    await stage.getByRole('button', { name: button, exact: true }).click();
    await expect(page.locator(button === 'About' ? '#about' : '#toc')).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await page.locator('#cta').click();
  await expect(page.locator('.view.on')).toHaveId(course.lessons.at(-1)!.id);
});
