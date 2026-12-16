/**
 * The frame of the course: the router (#lesson/step), the lesson list, progress and the light/dark switch.
 * The pages themselves are already in the HTML (written at build time from the YAML files).
 */
import course from 'virtual:course';
import { $, $$ } from '../ui/dom';
import { isDone, markDone, stepOf, visit } from './progress';
import { buildQuiz, wireCheck } from './questions';
import { show, wireSteps } from './stepper';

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
    a.classList.toggle('next', !!a.closest('.toc') && up?.id === id);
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
    const at = up ? stepOf(up.id) : 1;
    cta.href = '#' + go.id + (at > 1 ? '/' + at : '');
    cta.textContent = !up ? 'Revisit lesson 1' : n === 0 && at === 1 ? (cta.dataset.start ?? 'Start') : `Continue with lesson ${up.n}`;
  }
}

function done(id: string): void {
  if (id && markDone(id)) paint();
}

/* ---------- lesson list ---------- */

/** what to give the focus back to when the list closes */
let opener: HTMLElement | null = null;

function openToc(open: boolean, from: HTMLElement | null = menuBtn): void {
  const was = toc?.classList.contains('open');
  toc?.classList.toggle('open', open);
  menuBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
  document.documentElement.classList.toggle('toc-open', open);
  if (open) {
    opener = from;
    $('.toc-close', toc ?? document)?.focus();
  } else if (was) opener?.focus({ preventScroll: true });
}

/* ---------- router: #lesson is its first step, #lesson/4 its fourth ---------- */

const order = (id: string): number => byId.get(id)?.n ?? 0;

function route(first = false): void {
  const [name, step] = location.hash.replace(/^#/, '').split('/');
  const id = byId.has(name) ? name : 'home';
  const dir = order(id) < order(current) ? -1 : 1;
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
    const shown = show(view, Number(step), dir, !first);
    if (byId.has(id)) visit(id, shown);
  }
  const lesson = byId.get(id);
  document.title = (lesson ? `${lesson.n}. ${lesson.title} · ` : '') + course.title;
  paint();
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
  $$('[data-open-toc]').forEach((b) => b.addEventListener('click', () => openToc(true, b)));
  toc?.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('a, .toc-close')) openToc(false);
  });
  // on wide screens the list is a panel; a click on the dimmed page around it lands on <html>
  document.addEventListener('click', (e) => {
    if (e.target === document.documentElement) openToc(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') openToc(false);
  });
  wireTheme();
  wireSteps(done);
  window.addEventListener('hashchange', () => route());
  route(true);
}
