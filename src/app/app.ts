/**
 * The frame of the course: one lesson per screen, the lesson list, progress and the light/dark switch.
 * The pages themselves are already in the HTML (written at build time from the YAML files).
 */
import course from 'virtual:course';
import { $, $$ } from '../ui/dom';
import { isDone, markDone, visit } from './progress';
import { buildQuiz, wireCheck } from './questions';
import { mountVisuals } from './visuals';

const LESSONS = course.lessons;
const byId = new Map(LESSONS.map((l) => [l.id, l]));
let current = 'home';

const toc = $('#toc');
const segs = $('#segs');
const barMid = $('#bar-mid');
const menuBtn = $('#menu-btn');

const nextUp = (): (typeof LESSONS)[number] | undefined => LESSONS.find((l) => !isDone(l.id));

/* ---------- progress ---------- */

function paint(): void {
  const up = nextUp();
  $$('a[data-id]').forEach((a) => {
    const id = a.dataset.id ?? '';
    a.classList.toggle('done', isDone(id));
    const here = !!a.closest('.toc') && id === current;
    a.classList.toggle('on', here);
    if (here) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
    a.classList.toggle('next', !!a.closest('.part') && up?.id === id);
  });
  if (segs) {
    $$('i', segs).forEach((e, i) => {
      const l = LESSONS[i];
      e.className = (isDone(l.id) ? 'done' : '') + (l.id === current ? ' on' : '');
    });
  }
  const n = LESSONS.filter((l) => isDone(l.id)).length;
  const l = byId.get(current);
  if (barMid) {
    barMid.innerHTML = l
      ? `<span class="wide-only">Lesson </span><b>${l.n}</b> of ${LESSONS.length}`
      : n
        ? `<b>${n}</b> of ${LESSONS.length} done`
        : `${LESSONS.length} lessons`;
  }
  const cta = $<HTMLAnchorElement>('#cta');
  if (cta && LESSONS.length) {
    const go = up ?? LESSONS[0];
    cta.href = '#' + go.id;
    cta.textContent = n === 0 ? (cta.dataset.start ?? 'Start') : up ? `Continue with lesson ${up.n}: ${up.title}` : 'Revisit lesson 1';
  }
}

function done(id: string): void {
  if (id && markDone(id)) paint();
}

/* ---------- lesson list ---------- */

function openToc(open: boolean): void {
  toc?.classList.toggle('open', open);
  menuBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
  document.documentElement.classList.toggle('toc-open', open);
  if (open) $('.toc-close', toc ?? document)?.focus();
}

/* ---------- router: one lesson per screen ---------- */

function route(first = false): void {
  let id = location.hash.replace(/^#/, '');
  if (!byId.has(id)) id = 'home';
  current = id;
  $$('.view').forEach((v) => v.classList.toggle('on', v.id === id));
  const view = document.getElementById(id);
  if (view) {
    $$('.check[data-check]', view).forEach((host) => {
      if (host.dataset.on) return;
      host.dataset.on = '1';
      wireCheck(host, done);
    });
    $$('.quiz[data-quiz]', view).forEach((host) => {
      if (host.dataset.on) return;
      host.dataset.on = '1';
      buildQuiz(host, done);
    });
    void mountVisuals(view, done);
    // keep the current step of the pipeline in view on narrow screens
    const here = $('.map .on', view);
    if (here?.parentElement) here.parentElement.scrollLeft = Math.max(0, here.offsetLeft - 20);
  }
  const lesson = byId.get(id);
  if (lesson) visit(id);
  document.title = (lesson ? `${lesson.n}. ${lesson.title} · ` : '') + course.title;
  paint();
  if (!first) {
    window.scrollTo(0, 0);
    const h1 = view ? $('h1', view) : null;
    if (h1) {
      h1.tabIndex = -1;
      h1.focus({ preventScroll: true });
    }
  }
}

/* ---------- light and dark ---------- */

function wireTheme(): void {
  const root = document.documentElement;
  const dark = (): boolean => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  $('#theme-btn')?.addEventListener('click', () => {
    const t = dark() ? 'light' : 'dark';
    root.dataset.theme = t;
    try {
      localStorage.setItem('llm-theme', t);
    } catch {
      /* the choice then lasts for this visit only */
    }
  });
}

export function start(): void {
  menuBtn?.addEventListener('click', () => openToc(!toc?.classList.contains('open')));
  toc?.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('a, .toc-close')) openToc(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') openToc(false);
  });
  wireTheme();
  window.addEventListener('hashchange', () => route());
  route(true);
}
