/**
 * The shared visual parts every lesson's visuals are built from:
 * the work bench frame, token tiles, chance bars, vector strips, controls and a small chart.
 */
import * as LM from '../model/engine';
import { add, clamp, h, pct, s, set, type Child } from './dom';

/* ---------- the work bench ---------- */

export interface FigOptions {
  /** the one-line instruction shown on top */
  do?: string;
  /** 'real' = reads the live model, 'sketch' = an illustration, anything else is shown as a custom label */
  tag?: 'real' | 'sketch' | (string & {});
  /** where the "what just happened" line sits beside a landscape figure; default 'left', under the body */
  say?: 'left' | 'right';
  /** landscape column widths, e.g. '1fr 2fr'; default two equal columns */
  cols?: string;
  /** @deprecated does nothing; put `wide: true` on the visual's block in lesson.yaml */
  wide?: boolean;
}

export interface DepthCopy {
  idea: string;
  closer: string;
  full: string;
}

export interface Fig {
  el: HTMLElement;
  /** put the controls here */
  body: HTMLElement;
  /** the result area: beside the controls on landscape panes, below them otherwise; takes no room while empty */
  side: HTMLElement;
  /** Set a common or depth-specific result (trusted HTML). */
  say(copy?: string | DepthCopy): void;
}

/** A work bench: a short instruction on top, the thing to play with, and a line that says what just happened. */
export function fig(host: HTMLElement, o: FigOptions = {}): Fig {
  host.classList.add('fig', 'fresh');
  if (o.say === 'right') host.classList.add('say-r');
  // `fresh` drives the first-use hint, until the learner touches the figure
  const touched = (): void => host.classList.remove('fresh');
  host.addEventListener('pointerdown', touched, { capture: true, once: true });
  host.addEventListener('keydown', touched, { capture: true, once: true });
  const sayEl = h('div.fig-say', { 'aria-live': 'polite' });
  const body = h('div.fig-body');
  const side = h('div.fig-side');
  const tag =
    o.tag === 'real'
      ? h('span.live', 'Real model')
      : o.tag === 'sketch'
        ? h('span.live.sketch', 'Illustration')
        : o.tag
          ? h('span.live.sketch', o.tag)
          : null;
  const main = h('div.fig-main', o.cols ? { style: { '--fig-cols': o.cols } } : null, body, side, sayEl);
  set(host, h('div.fig-top', h('div.fig-do', o.do ?? ''), tag), main);
  let copy: string | DepthCopy = '';
  const paint = (): void => {
    const level = document.documentElement.dataset.depth;
    const html = typeof copy === 'string' ? copy : level === '3' ? copy.full : level === '2' ? copy.closer : copy.idea;
    if (sayEl.dataset.copy === html) return;
    sayEl.dataset.copy = html;
    sayEl.innerHTML = html;
  };
  sayEl.addEventListener('learn-depth', paint);
  return {
    el: host,
    body,
    side,
    say(next = '') {
      copy = next;
      paint();
    },
  };
}

/** Several views of one result, one at a time behind tabs. Large panes show them all, stacked. */
export function panels(items: readonly (readonly [label: string, el: HTMLElement])[], o: { label?: string } = {}): HTMLDivElement {
  const els = items.map(([, el]) => h('div.panel', el));
  const show = (k: number): void => els.forEach((e, i) => e.classList.toggle('on', i === k));
  show(0);
  return h(
    'div.panels',
    seg(
      items.map(([t], i) => [i, t] as const),
      0,
      show,
      { label: o.label ?? 'Show' },
    ),
    els,
  );
}

/** Synchronise optional diagram labels with the reading depth. */
const depthLabels = '.depth-closer, .depth-full, .depth-before-full';

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  const sync = (node: Element): void => {
    const depth = Number(root.dataset.depth ?? 1);
    const update = (label: Element): void => {
      const hidden = label.classList.contains('depth-before-full') ? depth >= 3 : depth < (label.classList.contains('depth-full') ? 3 : 2);
      label.toggleAttribute('hidden', hidden);
    };
    if (node.matches(depthLabels)) update(node);
    node.querySelectorAll(depthLabels).forEach(update);
  };

  new MutationObserver((records) => {
    if (records.some((record) => record.type === 'attributes')) {
      sync(root);
      return;
    }
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) sync(node);
      });
    }
  }).observe(root, { attributeFilter: ['data-depth'], childList: true, subtree: true });
  sync(root);
}

// Dispatch to currently mounted captions so removed figures do not retain event listeners.
globalThis.window?.addEventListener('learn-depth', () => {
  document.querySelectorAll('.fig-say').forEach((caption) => caption.dispatchEvent(new Event('learn-depth')));
});

const traces = new WeakMap<Element, Animation>();

/** Draw an SVG connection or briefly highlight the result of an action. */
export function trace(el: Element): void {
  const scope = el.closest('.fig') ?? el;
  traces.get(scope)?.cancel();
  if (!motion() || !active(el) || !el.animate) return;
  const length = el instanceof SVGGeometryElement ? Number(el.getAttribute('pathLength')) || el.getTotalLength() : 0;
  const frames =
    length > 0
      ? [{ strokeDasharray: `${length}px ${length}px`, strokeDashoffset: length }, { strokeDashoffset: 0 }]
      : [{ outline: '2px solid var(--deep)' }, { outline: '2px solid transparent' }];
  const animation = el.animate(frames, { duration: 320, easing: 'ease-out' });
  traces.set(scope, animation);
  const visibility = loop(el, () => animation.playState === 'running');
  visibility.stopped = () => animation.cancel();
}

/** Replace a diagram's contents, retaining focus on the same keyed control. */
export function setFigure<E extends Element>(el: E, ...children: Child[]): E {
  const selected = document.activeElement;
  const key = selected && el.contains(selected) ? selected.getAttribute('data-focus-key') : null;
  set(el, ...children);
  if (key) el.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  return el;
}

/* ---------- tokens ---------- */

export interface ToksOptions {
  cls?: string;
  /** tap handler; with `can`, only some tokens are tappable */
  on?: (i: number, w: string) => void;
  can?: (i: number, w: string) => boolean;
  /** do not colour tokens by their role */
  plain?: boolean;
  /** a small line under each token */
  sub?: readonly (string | number | null | undefined)[];
  /** indexes that show the "tap to change" mark */
  swap?: readonly number[];
  /** index of the selected token */
  sel?: number | null;
  /** fade this token and all after it */
  dimFrom?: number | null;
  /** highlighter strength per token, 0 to 1 */
  attn?: readonly (number | null | undefined)[];
  /** index of a token that just appeared */
  fresh?: number;
  /** '?' for an empty blank, or the word shown in it */
  blank?: string;
  blankSub?: string;
}

/** A row of token tiles. */
export function toks(words: readonly string[], o: ToksOptions = {}): HTMLDivElement {
  const row = h('div.toks', o.cls ? { cls: o.cls } : null);
  words.forEach((w, i) => {
    const tap = !!o.on && (!o.can || o.can(i, w));
    const kind = o.plain ? 'glue' : LM.kind(w);
    const swap = !!o.swap?.includes(i);
    const e = h(
      (tap ? 'button' : 'span') + '.tok.k-' + kind,
      tap
        ? {
            type: 'button',
            onclick: () => o.on?.(i, w),
            'aria-label': (swap ? 'Change the word ' : '') + w,
            'data-focus-key': 'token-' + i,
            'aria-pressed': !swap && o.sel !== undefined ? String(o.sel === i) : null,
          }
        : null,
      h('span.w', w),
      o.sub ? h('span.s', o.sub[i] ?? '') : null,
    );
    if (swap) e.classList.add('swap');
    if (o.sel === i) e.classList.add('sel');
    if (o.dimFrom != null && i >= o.dimFrom) e.classList.add('dim');
    const a = o.attn?.[i];
    if (a != null) {
      (e.firstChild as HTMLElement).style.setProperty('--a', (0.08 + 0.92 * a).toFixed(3));
      if (a > 0.45) e.classList.add('lit');
    }
    if (o.fresh === i) e.classList.add('new');
    row.appendChild(e);
  });
  if (o.blank != null) {
    row.appendChild(
      h(
        'span.tok.blank' + (o.blank === '?' ? '.q' : ''),
        h('span.w', o.blank === '?' ? '\u00a0' : o.blank),
        o.sub ? h('span.s', o.blankSub ?? '') : null,
      ),
    );
  }
  return row;
}

/* ---------- chance bars ---------- */

export interface BarItem {
  /** label */
  t: string;
  /** length, 0 to max */
  p: number;
  /** text on the right; defaults to p as a percentage */
  v?: string | null;
  /** 'hot' (highlighted), 'off', 'you', or a colour class such as 'c-good' */
  cls?: string;
  /** position of a thin marker line */
  mark?: number | null;
}

export interface Bars {
  el: HTMLDivElement;
  set(items: readonly BarItem[], o?: { max?: number }): void;
}

/** Chance bars that glide to their new length; percentages count to their new value. */
export function bars(host: HTMLElement, o: { lw?: string; max?: number } = {}): Bars {
  const box = h('div.bars', o.lw ? { style: { '--lw': o.lw } } : null);
  host.appendChild(box);
  interface Row {
    el: HTMLElement;
    t: HTMLElement;
    i: HTMLElement;
    u: HTMLElement;
    v: HTMLElement;
    /** the percentage on screen now, and the one it is counting to; null while the row shows custom text or nothing */
    now: number | null;
    to: number | null;
    cls: string | null;
  }
  const rows: Row[] = [];
  let count: Loop | null = null;
  return {
    el: box,
    set(items, o2 = {}) {
      const max = o2.max ?? o.max ?? 1;
      count?.stop();
      while (rows.length < items.length) {
        const t = h('span.t'),
          i = h('i'),
          u = h('u', { hidden: true }),
          v = h('span.v');
        const el = h('div.bar-row', t, h('span.tr', i, u), v);
        box.appendChild(el);
        rows.push({ el, t, i, u, v, now: null, to: null, cls: null });
      }
      const moving: { r: Row; from: number; to: number }[] = [];
      rows.forEach((r, k) => {
        const it = items[k];
        r.el.hidden = !it;
        if (!it) {
          r.now = r.to = null;
          return;
        }
        if (r.t.textContent !== it.t) {
          r.now = null;
          r.i.style.transition = 'none';
        } else r.i.style.removeProperty('transition');
        r.t.textContent = it.t;
        r.to = it.v == null ? it.p : null;
        if (r.to != null && r.now != null && pct(r.now) !== pct(r.to)) moving.push({ r, from: r.now, to: r.to });
        else {
          r.now = r.to;
          r.v.textContent = it.v ?? pct(it.p);
        }
        r.i.style.width = clamp((it.p / max) * 100, 0, 100).toFixed(1) + '%';
        const cls = it.cls ?? '';
        if (r.cls !== cls) {
          const wasHot = r.el.classList.contains('hot');
          r.el.className = 'bar-row' + (cls ? ' ' + cls : '');
          if (r.cls != null && !wasHot && r.el.classList.contains('hot')) pulse(r.el);
          r.cls = cls;
        }
        r.u.hidden = it.mark == null;
        if (it.mark != null) {
          const value = clamp((it.p / max) * 100, 0, 100);
          const ref = clamp((it.mark / max) * 100, 0, 100);
          r.u.style.left = ref.toFixed(1) + '%';
          r.u.parentElement?.style.setProperty('--delta-start', Math.min(value, ref).toFixed(1) + '%');
          r.u.parentElement?.style.setProperty('--delta-end', (100 - Math.max(value, ref)).toFixed(1) + '%');
        }
      });
      if (moving.length)
        count = tween(box, 300, (x) =>
          moving.forEach(({ r, from, to }) => {
            r.now = from + (to - from) * x;
            r.v.textContent = pct(x === 1 ? to : r.now);
          }),
        );
    },
  };
}

/** The n most likely next words as bar items; `hot` marks one word, `must` forces words into the list. */
export function topItems(probs: ArrayLike<number>, n: number, hot?: string | null, must?: readonly string[]): BarItem[] {
  let it = LM.top(probs, n).map((x) => ({ w: x.w, p: x.p }));
  (must ?? []).forEach((w) => {
    if (!it.some((x) => x.w === w)) it = it.slice(0, n - 1).concat([{ w, p: probs[LM.id[w]] }]);
  });
  return it.map((x) => ({ t: x.w, p: x.p, cls: x.w === hot ? 'hot' : '' }));
}

/* ---------- vectors ---------- */

/** Colour role of a vector strip: meaning, position, question, label (key), value, blend, or plain ink. */
export type VecRole = 'x' | 'pos' | 'q' | 'k' | 'v' | 'z' | 'ink';

/** A vector drawn as a strip of squares: strength = size of the number, stripes = negative. */
export function vec(arr: ArrayLike<number>, role: VecRole = 'x', o: { cw?: number; max?: number } = {}): HTMLSpanElement {
  const max = o.max ?? Math.max(1e-9, ...Array.from(arr, Math.abs));
  const e = h('span.vec.r-' + role, o.cw ? { style: { '--cw': o.cw + 'px' } } : null);
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    const c = h('i');
    c.style.setProperty('--o', (0.1 + 0.9 * Math.min(1, Math.abs(v) / max)).toFixed(2));
    if (v < 0) c.className = 'neg';
    e.appendChild(c);
  }
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', 'a list of ' + arr.length + ' numbers');
  return e;
}

/** A labelled row holding a vector strip. */
export function vrow(label: string, vecEl: Child, o: { sel?: boolean; small?: string; after?: string } = {}): HTMLDivElement {
  return h(
    'div',
    { cls: 'vrow' + (o.sel ? ' sel' : '') },
    h('span.vl', label, o.small ? h('small', o.small) : null),
    h('span', vecEl, o.after ? h('span.mono.vafter', o.after) : null),
  );
}

/* ---------- controls ---------- */

export type Choice<V> = HTMLDivElement & { value: V | null; setValue(v: V | null): void };
type Key = string | number;

/** A segmented control: exactly one option is on. */
export function seg<V extends Key>(
  opts: readonly (readonly [V, string])[],
  value: V | null,
  on: (v: V) => void,
  o: { wrap?: boolean; label?: string } = {},
): Choice<V> {
  const e = h('div.seg' + (o.wrap ? '.wrap' : ''), { role: 'group', 'aria-label': o.label ?? 'Choose' }) as Choice<V>;
  const paint = (): void =>
    btns.forEach((b, i) => {
      const sel = opts[i][0] === e.value;
      b.classList.toggle('on', sel);
      b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    });
  const btns = opts.map(([v, t]) =>
    h(
      'button',
      {
        type: 'button',
        onclick: () => {
          e.value = v;
          paint();
          on(v);
        },
      },
      t,
    ),
  );
  e.value = value;
  add(e, btns);
  paint();
  e.setValue = (v) => {
    e.value = v;
    paint();
  };
  return e;
}

/** A row of chips: pick one. Options are plain values or [value, label] pairs. */
export function chips<V extends Key>(
  opts: readonly (V | readonly [V, string])[],
  value: V | null,
  on: (v: V) => void,
  o: { label?: string } = {},
): Choice<V> {
  const e = h('div.row', { role: 'group', 'aria-label': o.label ?? 'Choose' }) as Choice<V>;
  const pairs = opts.map((v): readonly [V, string] => (Array.isArray(v) ? (v as readonly [V, string]) : [v as V, String(v)]));
  const paint = (): void =>
    btns.forEach((b, i) => {
      const sel = pairs[i][0] === e.value;
      b.classList.toggle('on', sel);
      b.setAttribute('aria-pressed', sel ? 'true' : 'false');
    });
  const btns = pairs.map(([val, t]) =>
    h(
      'button.chip',
      {
        type: 'button',
        onclick: () => {
          e.value = val;
          paint();
          on(val);
        },
      },
      t,
    ),
  );
  e.value = value;
  add(e, btns);
  paint();
  e.setValue = (v) => {
    e.value = v;
    paint();
  };
  return e;
}

export interface SliderOptions {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  /** how the value is written next to the label */
  fmt?: (v: number) => string | number;
  /** captions under the two ends */
  lo?: string;
  hi?: string;
  on?: (v: number) => void;
}

export interface Slider {
  el: HTMLLabelElement;
  readonly value: number;
  set(v: number): void;
}

export function slider(o: SliderOptions): Slider {
  const out = h('output');
  const inp = h('input', { type: 'range', min: o.min, max: o.max, step: o.step ?? 1, value: o.value, 'aria-label': o.label });
  const fmt = o.fmt ?? ((v: number) => v);
  const paint = (): void => {
    out.textContent = String(fmt(+inp.value));
    inp.style.setProperty('--at', (((+inp.value - o.min) / (o.max - o.min)) * 100).toFixed(1) + '%');
  };
  inp.addEventListener('change', () => pulse(out));
  inp.addEventListener('input', () => {
    paint();
    o.on?.(+inp.value);
  });
  paint();
  const el = h(
    'label.ctl',
    h('span.ctl-h', h('span', o.label), out),
    inp,
    o.lo ? h('small', h('span', o.lo), h('span', o.hi ?? '')) : null,
  );
  return {
    el,
    get value() {
      return +inp.value;
    },
    set(v) {
      inp.value = String(v);
      paint();
    },
  };
}

/** A button. `cls` is a space-separated list: 'go' (primary), 'ghost', 'sm'. */
export function btn(t: string, on: () => void, cls?: string): HTMLButtonElement {
  return h('button', { cls: 'btn' + (cls ? ' ' + cls : ''), type: 'button', onclick: on }, t);
}

/* ---------- a small line chart ---------- */

export interface ChartOptions {
  w?: number;
  h?: number;
  /** left and bottom padding */
  pl?: number;
  pb?: number;
  label?: string;
  x: readonly [number, number];
  y: readonly [number, number];
  /** tick values and their formatters */
  yt?: readonly number[];
  xt?: readonly number[];
  yf?: (t: number) => string | number;
  xf?: (t: number) => string | number;
  /** axis captions */
  xl?: string;
  yl?: string;
}

export type Pt = readonly [number, number];

export interface Chart {
  el: SVGSVGElement;
  g: SVGGElement;
  sx(x: number): number;
  sy(y: number): number;
  d(pts: readonly Pt[]): string;
  W: number;
  H: number;
  pl: number;
  pb: number;
  clear(): void;
  line(pts: readonly Pt[], cls?: string): SVGPathElement;
  dot(x: number, y: number, r?: number): SVGCircleElement;
  text(x: number, y: number, t: string | number, cls?: string, anchor?: string): SVGTextElement;
}

export function chart(o: ChartOptions): Chart {
  const W = o.w ?? 340,
    H = o.h ?? 170,
    pl = o.pl ?? 34,
    pr = 10,
    pt = 10,
    pb = o.pb ?? 24;
  const svg = s('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': o.label ?? 'chart' });
  const [x0, x1] = o.x,
    [y0, y1] = o.y;
  const sx = (x: number): number => pl + ((x - x0) / (x1 - x0)) * (W - pl - pr);
  const sy = (y: number): number => H - pb - ((clamp(y, y0, y1) - y0) / (y1 - y0)) * (H - pt - pb);
  (o.yt ?? []).forEach((t) => {
    add(svg, [
      s('line', { class: 'ax', x1: pl, x2: W - pr, y1: sy(t), y2: sy(t), 'stroke-dasharray': t === y0 ? null : '2 4' }),
      s('text', { x: pl - 6, y: sy(t) + 4, 'text-anchor': 'end' }, o.yf ? o.yf(t) : t),
    ]);
  });
  (o.xt ?? []).forEach((t) => {
    svg.appendChild(s('text', { x: sx(t), y: H - 6, 'text-anchor': 'middle' }, o.xf ? o.xf(t) : t));
  });
  if (o.xl) svg.appendChild(s('text', { x: W - pr, y: H - 6, 'text-anchor': 'end' }, o.xl));
  // top right: a falling curve starts top left, and the label must not sit on it
  if (o.yl) svg.appendChild(s('text', { x: W - pr, y: pt + 8, 'text-anchor': 'end' }, o.yl));
  const g = s('g');
  svg.appendChild(g);
  const d = (pts: readonly Pt[]): string => pts.map((p, i) => (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join('');
  return {
    el: svg,
    g,
    sx,
    sy,
    d,
    W,
    H,
    pl,
    pb,
    clear() {
      g.textContent = '';
    },
    line(pts, cls) {
      const p = s('path', { class: cls ?? 'ln', d: d(pts) });
      g.appendChild(p);
      return p;
    },
    dot(x, y, r) {
      const c = s('circle', { class: 'dot', cx: sx(x), cy: sy(y), r: r ?? 6 });
      g.appendChild(c);
      return c;
    },
    text(x, y, t, cls, anchor) {
      const e = s('text', { class: cls ?? 'svgt', x: sx(x), y: sy(y), 'text-anchor': anchor ?? 'start' }, t);
      g.appendChild(e);
      return e;
    },
  };
}

/* ---------- animation ---------- */

/** True while the visual is on screen: false on a hidden lesson, a hidden step and a hidden face. */
export function active(host: Element): boolean {
  // client rects rather than offsetParent, so SVG hosts work too
  return host.isConnected && host.getClientRects().length > 0;
}

export interface Loop {
  stop(): void;
  readonly on: boolean;
  /** called when the loop ends because the learner left the visual */
  stopped?: () => void;
}

/**
 * Long work, such as training a model before a figure can show it, done a slice each frame so the page never
 * freezes. `step` does a little (one nudge) and returns true once everything is done; then `done` runs, once.
 * Work that is already done finishes at once. If the learner leaves first, the host is emptied and built again
 * when they come back, so `step` must keep its own progress. `data-busy` on the host tells the browser tests to wait.
 */
export function work(host: HTMLElement, step: () => boolean, done: () => void): Loop | null {
  delete host.dataset.busy; // an earlier job on this host may have been stopped halfway
  if (step()) {
    done();
    return null;
  }
  host.dataset.busy = '1';
  const job = loop(host, () => {
    const t0 = performance.now();
    while (performance.now() - t0 < 10) {
      if (!step()) continue;
      delete host.dataset.busy;
      done();
      return false;
    }
  });
  job.stopped = () => {
    delete host.dataset.busy;
    delete host.dataset.on;
    host.replaceChildren();
  };
  return job;
}

/** Run fn every animation frame while the visual is on screen; fn returns false to stop. */
export function loop(host: Element, fn: () => boolean | void): Loop {
  let on = true;
  const api: Loop = {
    stop() {
      on = false;
    },
    get on() {
      return on;
    },
  };
  const tick = (): void => {
    if (!on) return;
    if (!active(host)) {
      on = false;
      api.stopped?.();
      return;
    }
    if (fn() === false) {
      on = false;
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return api;
}

/** False when the learner asked their device for less motion. */
export const motion = (): boolean => !matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Call draw(t) with t easing from 0 to 1 over `ms`, then done(). With reduced motion it jumps to the end at once,
 * and if the visual is hidden half-way it also finishes. Only `.stop()` leaves it unfinished.
 */
export function tween(host: Element, ms: number, draw: (t: number) => void, done?: () => void): Loop {
  const finish = (): void => {
    draw(1);
    done?.();
  };
  if (!motion()) {
    finish();
    return { stop() {}, on: false };
  }
  const t0 = performance.now();
  const l = loop(host, () => {
    const x = clamp((performance.now() - t0) / ms, 0, 1);
    if (x < 1) {
      draw(1 - (1 - x) ** 3);
      return;
    }
    finish();
    return false;
  });
  l.stopped = finish;
  return l;
}

function unpulse(this: Element, e: Event): void {
  if (e.target === this) this.classList.remove('pulse');
}

/** Flash a soft ring around an element, to point at something that just changed. Safe to call again. */
export function pulse(el: Element): void {
  el.classList.remove('pulse');
  void el.getBoundingClientRect(); // reflow, so re-adding the class replays the animation
  el.classList.add('pulse');
  el.addEventListener('animationend', unpulse);
}
