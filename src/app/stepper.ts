/**
 * A lesson is a row of steps, shown one at a time. On small screens a step with words and a figure
 * has two faces (words first, then the figure alone); Continue and Back flip the face before they
 * change the step. How many faces a step has is decided in CSS (--faces in layout.css).
 */
import { $, $$ } from '../ui/dom';
import { depth, wireDepth } from './depth';
import { mountVisuals } from './visuals';

let view: HTMLElement | null = null;
let onDone: (lessonId: string) => void = () => {};

const stepsOf = (v: HTMLElement): HTMLElement[] => $$('.step', v);
const current = (): HTMLElement | null => (view ? $('.step.on', view) : null);
const faces = (step: HTMLElement): number => (getComputedStyle(step).getPropertyValue('--faces').trim() === '2' ? 2 : 1);
/** 1 for the lesson itself, 2 for a "more" section, 3 for the `advanced: true` section. Written into the page at build time. */
const level = (step: HTMLElement | undefined): number => Number(step?.dataset.level ?? 1);
const link = (i: number): string => '#' + (i + 1);

/** Point Back and Continue at the right places, and draw the marks of the path. `said` is announced before the step number. */
function paintPager(v: HTMLElement, step: HTMLElement, said = ''): void {
  const pager = $('.pager', v);
  if (!pager) return;
  const all = stepsOf(v);
  const i = all.indexOf(step);
  // Continue walks the chosen depth, and as deep as the step it is pressed on: a section opened by its link is read to its end
  const chosen = depth();
  const own = level(step);
  const ok = (s: HTMLElement): boolean => level(s) <= Math.max(chosen, own);
  const next = all.findIndex((s, k) => k > i && ok(s));
  // Back from the first step of a section that was opened by its link returns to the summary
  const first = own > chosen && level(all[i - 1]) < own;
  const prev = all.findLastIndex((s, k) => k < i && (first ? level(s) === 1 : ok(s)));
  // where the first Back and the last Continue lead was written into the page at build time
  const go = $<HTMLAnchorElement>('.pg-next', pager);
  if (go) {
    go.href = next >= 0 ? link(next) : (v.dataset.next ?? './');
    const flips = faces(step) === 2 && step.dataset.face !== 'fig';
    const stays = next >= 0 || flips;
    go.textContent = stays ? 'Continue' : (v.dataset.nextLabel ?? 'Continue');
    go.classList.toggle('leave', !stays);
  }
  const back = $<HTMLAnchorElement>('.pg-back', pager);
  if (back) back.href = prev >= 0 ? link(prev) : (v.dataset.prev ?? './');

  const path = all.filter((s) => level(s) <= chosen);
  // a step off the path hangs off the "In one line" step, so that mark stays the current one
  const on = path.includes(step);
  const at = on ? path.indexOf(step) : path.findIndex((s) => s.dataset.kind === 'take');
  const pos = $('.pg-pos', pager);
  if (pos && pos.children.length !== path.length) {
    pos.replaceChildren(
      ...path.map((s, k) => {
        const mark = document.createElement('i');
        if (k && s.hasAttribute('data-group')) mark.dataset.part = '';
        return mark;
      }),
    );
    pos.style.setProperty('--n', String(path.length));
    pos.style.setProperty('--p', String($$('[data-part]', pos).length));
  }
  $$('.pg-pos i', pager).forEach((dot, k) => (dot.className = k < at ? 'done' : k === at ? 'on' : ''));
  const compact = $('.pg-count', pager);
  if (compact) compact.textContent = at < 0 ? 'Extra' : `${at + 1}/${path.length}`;
  const n = $('.pg-n', pager);
  if (n) n.textContent = said + (on ? `Step ${at + 1} of ${path.length}` : 'Optional step');
}

/** Show step `n` (counted from 1, clamped) of a view. Returns the step number actually shown. */
export function show(v: HTMLElement, n: number, dir: 1 | -1, focus: boolean): number {
  const all = stepsOf(v);
  const i = Math.min(Math.max(Math.trunc(n) || 1, 1), all.length) - 1;
  const step = all[i];
  if (!step) return 1;
  if (v === view) {
    const was = all.indexOf(current() ?? step);
    if (was !== i) dir = i > was ? 1 : -1;
  }
  view = v;
  $('.stage', v)?.style.setProperty('--dir', String(dir));
  for (const s of all) {
    s.classList.toggle('on', s === step);
    delete s.dataset.face;
  }
  paintPager(v, step);
  void mountVisuals(step, onDone);
  if (focus) step.focus({ preventScroll: true });
  return i + 1;
}

function flip(v: HTMLElement, step: HTMLElement, face: 'text' | 'fig'): void {
  $('.stage', v)?.style.setProperty('--dir', face === 'fig' ? '1' : '-1');
  step.dataset.face = face;
  // the same slide as a step change, played again
  step.style.animation = 'none';
  void step.offsetWidth;
  step.style.animation = '';
  paintPager(v, step);
  void mountVisuals(step, onDone);
  step.focus({ preventScroll: true });
}

/** Press Back or Continue, unless the button is out of action (a quiz is running). */
function press(dir: number): boolean {
  const a = $(dir > 0 ? '.lesson.on .pg-next' : '.lesson.on .pg-back');
  if (!a || getComputedStyle(a).visibility === 'hidden') return false;
  a.click();
  return true;
}

const KEYS: Record<string, number> = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 };

export function wireSteps(done: (lessonId: string) => void): void {
  onDone = done;
  // a new depth changes the path around the reader, never the step they are on
  wireDepth((name) => {
    const step = current();
    if (view && step) paintPager(view, step, `Depth: ${name}. `);
  });

  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest('.pg-next, .pg-back') : null;
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const step = current();
    if (!view || !step || faces(step) < 2) return;
    const forward = a.classList.contains('pg-next');
    if (forward === (step.dataset.face === 'fig')) return; // no face left in that direction: follow the link
    e.preventDefault();
    flip(view, step, forward ? 'fig' : 'text');
  });

  document.addEventListener('keydown', (e) => {
    const dir = KEYS[e.key];
    if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target instanceof Element && e.target.closest('input, select, textarea, [contenteditable]')) return;
    if ($(':popover-open, dialog[open]')) return;
    if (press(dir)) e.preventDefault();
  });

  // swipe: a quick, clearly horizontal move of one finger
  const down = new Set<number>();
  let from: { id: number; x: number; y: number; t: number } | null = null;
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (e.isPrimary) down.clear();
    down.add(e.pointerId);
    from = null;
    const t = e.target;
    if (
      $('dialog[open]') ||
      down.size > 1 ||
      !(t instanceof Element) ||
      !t.closest('.lesson.on .stage') ||
      t.closest('input, select, textarea, [data-noswipe]')
    )
      return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
  });
  document.addEventListener('pointercancel', (e) => {
    down.delete(e.pointerId);
    from = null;
  });
  document.addEventListener('pointerup', (e) => {
    down.delete(e.pointerId);
    const s = from;
    from = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 56 && Math.abs(dx) > 2 * Math.abs(e.clientY - s.y) && e.timeStamp - s.t < 600) press(dx < 0 ? 1 : -1);
  });

  // turning the phone or resizing can give a step its second face, or take it away
  window.addEventListener('resize', () => {
    const step = current();
    if (!view || !step) return;
    // The split view shows both panes. Preserve the selected face for folding back.
    paintPager(view, step);
    void mountVisuals(step, onDone);
  });
}
