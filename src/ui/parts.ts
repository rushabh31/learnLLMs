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
  /** let the visual grow wider than the reading column on large screens */
  wide?: boolean;
}

export interface Fig {
  el: HTMLElement;
  /** put the interactive parts here */
  body: HTMLElement;
  /** set the line that says what just happened (trusted HTML) */
  say(html?: string): void;
}

/** A work bench: a short instruction on top, the thing to play with, and a line that says what just happened. */
export function fig(host: HTMLElement, o: FigOptions = {}): Fig {
  host.classList.add('fig');
  if (o.wide) host.classList.add('wide');
  const sayEl = h('div.fig-say', { 'aria-live': 'polite' });
  const body = h('div.fig-body');
  const tag =
    o.tag === 'real'
      ? h('span.live', 'Real model')
      : o.tag === 'sketch'
        ? h('span.live.sketch', 'Illustration')
        : o.tag
          ? h('span.live.sketch', o.tag)
          : null;
  set(host, h('div.fig-top', h('div.fig-do', o.do ?? ''), tag), body, sayEl);
  return {
    el: host,
    body,
    say: (html) => {
      sayEl.innerHTML = html ?? '';
    },
  };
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
      tap ? { type: 'button', onclick: () => o.on?.(i, w), 'aria-label': (swap ? 'Change the word ' : '') + w } : null,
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

/** Chance bars that glide to their new length. */
export function bars(host: HTMLElement, o: { lw?: string; max?: number } = {}): Bars {
  const box = h('div.bars', o.lw ? { style: { '--lw': o.lw } } : null);
  host.appendChild(box);
  interface Row {
    el: HTMLElement;
    t: HTMLElement;
    i: HTMLElement;
    u: HTMLElement;
    v: HTMLElement;
  }
  const rows: Row[] = [];
  return {
    el: box,
    set(items, o2 = {}) {
      const max = o2.max ?? o.max ?? 1;
      while (rows.length < items.length) {
        const t = h('span.t'),
          i = h('i'),
          u = h('u', { hidden: true }),
          v = h('span.v');
        const el = h('div.bar-row', t, h('span.tr', i, u), v);
        box.appendChild(el);
        rows.push({ el, t, i, u, v });
      }
      rows.forEach((r, k) => {
        const it = items[k];
        r.el.hidden = !it;
        if (!it) return;
        r.t.textContent = it.t;
        r.v.textContent = it.v ?? pct(it.p);
        r.i.style.width = clamp((it.p / max) * 100, 0, 100).toFixed(1) + '%';
        r.el.className = 'bar-row' + (it.cls ? ' ' + it.cls : '');
        r.u.hidden = it.mark == null;
        if (it.mark != null) r.u.style.left = clamp((it.mark / max) * 100, 0, 100).toFixed(1) + '%';
      });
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
  if (o.yl) svg.appendChild(s('text', { x: pl + 4, y: pt + 8 }, o.yl));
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

/** True while the visual's lesson is the one on screen. */
export function active(host: Element): boolean {
  const v = host.closest('.view');
  return !!v && v.classList.contains('on') && host.isConnected;
}

export interface Loop {
  stop(): void;
  readonly on: boolean;
  /** called when the loop ends because the learner left the lesson */
  stopped?: () => void;
}

/** Run fn every animation frame while the visual's lesson is on screen; fn returns false to stop. */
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
