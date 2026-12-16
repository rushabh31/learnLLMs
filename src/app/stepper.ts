/**
 * A lesson is a row of steps, shown one at a time. On small screens a step with words and a figure
 * has two faces (words first, then the figure alone); Continue and Back flip the face before they
 * change the step. How many faces a step has is decided in CSS (--faces in layout.css).
 */
import course from 'virtual:course';
import { $, $$ } from '../ui/dom';
import { mountVisuals } from './visuals';

const LESSONS = course.lessons;
let view: HTMLElement | null = null;
let onDone: (lessonId: string) => void = () => {};

const stepsOf = (v: HTMLElement): HTMLElement[] => $$('.step', v);
const current = (): HTMLElement | null => (view ? $('.step.on', view) : null);
const faces = (step: HTMLElement): number => (getComputedStyle(step).getPropertyValue('--faces').trim() === '2' ? 2 : 1);
const main = (step: HTMLElement | undefined): boolean => !!step && !step.hasAttribute('data-optional');
/** A step of an `advanced: true` section. Only its own "Go deeper" link opens it; the other steps walk past it. */
const deep = (step: HTMLElement | undefined): boolean => !!step && step.hasAttribute('data-deep');
const link = (id: string, i: number): string => (i ? `#${id}/${i + 1}` : `#${id}`);

/** Point Back and Continue at the right places, and move the dots. */
function paintPager(v: HTMLElement, step: HTMLElement): void {
  const pager = $('.pager', v);
  if (!pager) return;
  const all = stepsOf(v);
  const i = all.indexOf(step);
  // from a main step we stay on the main path; from an optional step we take whatever comes next,
  // except that only an advanced step leads into an advanced step
  const ok = (s: HTMLElement): boolean => (main(step) ? main(s) : deep(step) || !deep(s));
  const next = all.findIndex((s, k) => k > i && ok(s));
  // Back from the first advanced step returns to the summary it was opened from
  const first = deep(step) && !deep(all[i - 1]);
  const prev = all.findLastIndex((s, k) => k < i && (first ? main(s) : ok(s)));
  const li = LESSONS.findIndex((l) => l.id === v.id);
  const after = LESSONS[li + 1];
  const before = LESSONS[li - 1];

  const go = $<HTMLAnchorElement>('.pg-next', pager);
  if (go) {
    go.href = next >= 0 ? link(v.id, next) : '#' + (after?.id ?? 'home');
    const flips = faces(step) === 2 && step.dataset.face !== 'fig';
    go.textContent = next >= 0 || flips ? 'Continue' : after ? `Next: ${after.title}` : 'Back to the start';
  }
  const back = $<HTMLAnchorElement>('.pg-back', pager);
  if (back) back.href = prev >= 0 ? link(v.id, prev) : '#' + (before?.id ?? 'home');

  const path = all.filter(main);
  // optional steps hang off the "In one line" step, so its dot stays the current one
  const at = main(step) ? path.indexOf(step) : path.findIndex((s) => s.dataset.kind === 'take');
  $$('.pg-pos i', pager).forEach((dot, k) => (dot.className = k < at ? 'done' : k === at ? 'on' : ''));
  const n = $('.pg-n', pager);
  if (n) n.textContent = main(step) ? `Step ${at + 1} of ${path.length}` : 'Optional step';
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
    if ($('.toc.open, :popover-open')) return;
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
    if (down.size > 1 || !(t instanceof Element) || !t.closest('.lesson.on .stage') || t.closest('input, [data-noswipe]')) return;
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
    if (faces(step) < 2) delete step.dataset.face;
    paintPager(view, step);
    void mountVisuals(step, onDone);
  });
}
