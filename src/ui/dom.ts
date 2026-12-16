/** Tiny DOM helpers. The whole site is built with these two functions: `h` for HTML and `s` for SVG. */

export type Child = Node | string | number | null | undefined | false | Child[];

export interface Attrs {
  /** extra class names, added to the ones in the tag string */
  cls?: string | null | false;
  /** inner HTML (trusted strings only) */
  html?: string;
  /** CSS properties, including custom properties such as `--a` */
  style?: Record<string, string | number>;
  [key: string]: unknown;
}

type TagOf<K extends string> = K | `${K}.${string}`;

function isChild(a: unknown): a is Child {
  return a == null || typeof a !== 'object' || a instanceof Node || Array.isArray(a);
}

/** Append children, skipping null, false and empty strings. Nested arrays are flattened. */
export function add<E extends Element>(e: E, kids: Child[]): E {
  for (const k of kids.flat(9) as Exclude<Child, Child[]>[]) {
    if (k == null || k === false || k === '') continue;
    e.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return e;
}

/** Replace the content of an element. */
export function set<E extends Element>(e: E, ...kids: Child[]): E {
  e.textContent = '';
  return add(e, kids);
}

/**
 * Build an HTML element: `h('button.chip.on', { type: 'button', onclick }, 'label')`.
 * The first argument is `tag.class.class`; attributes are optional; the rest are children.
 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: TagOf<K>, a?: Attrs | Child, ...kids: Child[]): HTMLElementTagNameMap[K];
export function h(tag: string, a?: Attrs | Child, ...kids: Child[]): HTMLElement;
export function h(tag: string, a?: Attrs | Child, ...kids: Child[]): HTMLElement {
  const parts = tag.split('.');
  const e = document.createElement(parts[0] || 'div');
  if (parts.length > 1) e.className = parts.slice(1).join(' ');
  if (isChild(a)) {
    kids.unshift(a);
  } else {
    for (const k of Object.keys(a)) {
      const v = a[k];
      if (v == null || v === false) continue;
      if (k === 'html') e.innerHTML = String(v);
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener);
      else if (k === 'style')
        for (const [p, val] of Object.entries(v as Record<string, string | number>)) e.style.setProperty(p, String(val));
      else if (k === 'cls') e.className += (e.className ? ' ' : '') + String(v);
      else e.setAttribute(k, v === true ? '' : String(v));
    }
  }
  return add(e, kids);
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export type SvgAttrs = Record<string, string | number | null | undefined>;

/** Build an SVG element. Colours that use CSS variables are set as styles so they follow the theme. */
export function s<K extends keyof SVGElementTagNameMap>(tag: K, a?: SvgAttrs | null, ...kids: Child[]): SVGElementTagNameMap[K];
export function s(tag: string, a?: SvgAttrs | null, ...kids: Child[]): SVGElement {
  const e = document.createElementNS(SVG_NS, tag);
  if (a) {
    for (const k of Object.keys(a)) {
      const v = a[k];
      if (v == null) continue;
      if ((k === 'fill' || k === 'stroke') && String(v).includes('var(')) e.style.setProperty(k, String(v));
      else e.setAttribute(k, String(v));
    }
  }
  return add(e, kids);
}

export const $ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document): E | null => root.querySelector<E>(sel);
export const $$ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document): E[] =>
  Array.from(root.querySelectorAll<E>(sel));

/* ---------- number formatting ---------- */

/** A chance as a percentage: 0.493 -> "49%". */
export const pct = (p: number): string => (p >= 0.995 ? '100%' : p < 0.005 ? '<1%' : Math.round(p * 100) + '%');

/** 3643 -> "3,643" */
export const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/** 175e9 -> "175 billion" */
export function big(n: number): string {
  const units: [number, string][] = [
    [1e12, ' trillion'],
    [1e9, ' billion'],
    [1e6, ' million'],
    [1e3, ' thousand'],
  ];
  for (const [v, t] of units) {
    if (n >= v) {
      const x = n / v;
      return (x >= 100 ? Math.round(x) : x >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100) + t;
    }
  }
  return String(Math.round(n));
}

export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
