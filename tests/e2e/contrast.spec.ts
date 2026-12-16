/**
 * Every word on every screen is readable, in light and in dark: WCAG contrast measured against the pixels
 * actually painted behind it (so gradients, highlighter bands and tints count), before and after the
 * screen's controls are used. Runs on the phone and laptop projects.
 */
import { expect, test, type Page } from '@playwright/test';
import { exercise, FIGS, open, pages, walk } from './walk';

const PROJECTS = ['phone', 'laptop'];
const NO_TEXT = `*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important;
  text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important }
  svg text, svg text * { fill: transparent !important }`;
const shot = { animations: 'disabled', caret: 'hide', scale: 'css' } as const;

/** Runs in the page: compares each visible piece of text with what is painted behind it. */
async function judge({ a, b }: { a: string; b: string }): Promise<{ nodes: number; failures: string[] }> {
  const pixels = async (png: string): Promise<ImageData> => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    return c.getImageData(0, 0, img.width, img.height);
  };
  const [A, B] = await Promise.all([pixels(a), pixels(b)]);
  const ink = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
  const rgba = (css: string): number[] => {
    ink.clearRect(0, 0, 1, 1);
    ink.fillStyle = css;
    ink.fillRect(0, 0, 1, 1);
    return [...ink.getImageData(0, 0, 1, 1).data];
  };
  const lum = (c: readonly number[]): number => {
    const [r, g, bl] = c.slice(0, 3).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const ratio = (x: readonly number[], y: readonly number[]): number => {
    const [lo, hi] = [lum(x), lum(y)].sort((p, q) => p - q);
    return (hi + 0.05) / (lo + 0.05);
  };

  const view = document.querySelector('.view.on')!;
  const step = view.querySelector<HTMLElement>('.step.on');
  const where = `${view.id}/${step?.dataset.step ?? 'home'}`;
  const found: { e: Element; text: string; box: { x0: number; y0: number; x1: number; y1: number }[] }[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const e = n.parentElement;
    const text = n.textContent!.trim();
    if (!e || !text || e.closest("[disabled], [aria-disabled='true'], [aria-hidden='true'], .pg-pos, .pg-n, .skip, noscript")) continue;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const box = [...range.getClientRects()]
      .map((r) => ({
        x0: Math.max(0, Math.ceil(r.left)),
        y0: Math.max(0, Math.ceil(r.top)),
        x1: Math.min(B.width, Math.floor(r.right)),
        y1: Math.min(B.height, Math.floor(r.bottom)),
      }))
      .filter((r) => r.x1 - r.x0 >= 2 && r.y1 - r.y0 >= 2);
    if (box.length) found.push({ e, text, box });
  }

  const failures: string[] = [];
  const every = Math.max(1, Math.floor(found.length / 20));
  found.forEach(({ e, text, box }, k) => {
    const s = getComputedStyle(e);
    const fg = rgba(e instanceof SVGElement ? s.fill : s.color);
    let alpha = fg[3] / 255;
    for (let p: Element | null = e; p; p = p.parentElement) alpha *= Number(getComputedStyle(p).opacity);
    const behind: number[][] = [];
    let drawn = false;
    for (const r of box) {
      for (let y = r.y0; y < r.y1; y++) {
        for (let x = r.x0; x < r.x1; x++) {
          const i = (y * B.width + x) * 4;
          behind.push([B.data[i], B.data[i + 1], B.data[i + 2]]);
          if (
            !drawn &&
            Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 24
          )
            drawn = true;
        }
      }
    }
    behind.sort((p, q) => lum(p) - lum(q));
    const worst = Math.min(
      ...[0.1, 0.9].map((q) => {
        const bg = behind[Math.floor((behind.length - 1) * q)];
        return ratio(
          bg.map((v, i) => fg[i] * alpha + v * (1 - alpha)),
          bg,
        );
      }),
    );
    const size = parseFloat(s.fontSize);
    const need = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    const cls = e.getAttribute('class');
    const label = `${where} ${e.tagName.toLowerCase()}${cls ? '.' + cls.trim().split(/\s+/).join('.') : ''} "${text.slice(0, 48)}"`;
    if (worst < need) failures.push(`${label} ${worst.toFixed(2)} (needs ${need})`);
    else if (!drawn && k % every === 0) failures.push(`${label} is not drawn: something covers it`);
  });
  return { nodes: found.length, failures };
}

async function measure(page: Page): Promise<{ nodes: number; failures: string[] }> {
  const a = await page.screenshot(shot);
  const style = await page.addStyleTag({ content: NO_TEXT });
  const b = await page.screenshot(shot);
  await style.evaluate((el) => (el as Element).remove());
  return page.evaluate(judge, { a: a.toString('base64'), b: b.toString('base64') });
}

test.beforeEach(({ browserName: _any }, info) => {
  test.skip(!PROJECTS.includes(info.project.name), 'contrast is measured on the phone and the laptop');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });

    for (const id of pages) {
      test(`contrast ${id} ${scheme}`, async ({ page }) => {
        test.setTimeout(600_000);
        const failures = new Set<string>();
        let nodes = 0;
        const check = async (): Promise<void> => {
          if (!FIGS && id !== 'home' && (await page.locator('.view.on .step.on > .step-fig').isVisible())) return;
          const res = await measure(page);
          nodes += res.nodes;
          res.failures.forEach((f) => failures.add(f));
        };
        await walk(page, id, async () => {
          await page.mouse.move(0, 0);
          await check();
          await exercise(page, id, FIGS || id === 'home', check);
        });
        expect([...failures]).toEqual([]);
        if (id !== 'home') expect(nodes, 'the walk measured real text').toBeGreaterThan(30);
      });
    }
  });
}

test('contrast: the check catches unreadable text', async ({ page }) => {
  await open(page, 'home');
  expect((await measure(page)).nodes).toBeGreaterThan(10);
  await page.locator('#home .step-text').evaluate((el) => {
    el.insertAdjacentHTML('afterbegin', '<p style="color:#777;background:#888">probe</p>');
  });
  expect((await measure(page)).failures.join('\n')).toContain('"probe"');
});
