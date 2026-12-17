/**
 * The frame of every page: which step is showing (#3), the lesson list, progress and the light/dark switch.
 * A page holds one view (the start, a lesson, the list of papers or a paper), already in the HTML: it was written
 * at build time from the YAML files. Going to another lesson or paper is an ordinary link to another page.
 */
import course from 'virtual:course';
import { $, $$ } from '../ui/dom';
import { isDone, markDone, stepOf, visit } from './progress';
import { buildQuiz, wireCheck } from './questions';
import { show, wireSteps } from './stepper';

const LESSONS = course.lessons;
/** the one view of this page, and the name its progress is kept under ('home', a lesson id, 'papers', 'papers/<id>') */
const view = $('.view');
const current = view?.dataset.key ?? 'home';
/** the way from this page to the top of the site: './', '../' or '../../' */
const ROOT = document.documentElement.dataset.root ?? './';
const lessonUrl = (id: string, step = 1): string => `${ROOT}lessons/${id}/${step > 1 ? '#' + step : ''}`;

const toc = $<HTMLDialogElement>('#toc')!;
const segs = $('#segs');
const barMid = $('#bar-mid');
const menuBtn = $('#menu-btn');

const nextUp = (): string | undefined => LESSONS.find((id) => !isDone(id));

/* ---------- progress ---------- */

function paint(): void {
  const up = nextUp();
  $$('a[data-id]').forEach((a) => {
    const id = a.dataset.id!;
    a.classList.toggle('done', isDone(id));
    const inToc = a.closest('.toc');
    const here = inToc && id === current;
    if (here) a.setAttribute('aria-current', 'page');
    a.classList.toggle('next', !!inToc && !here && up === id);
  });
  if (segs) {
    $$('i', segs).forEach((e, i) => {
      const id = LESSONS[i];
      e.className = (isDone(id) ? 'done' : '') + (id === current ? ' on' : '');
    });
  }
  const n = LESSONS.filter(isDone).length;
  const position = LESSONS.indexOf(current) + 1;
  if (barMid) {
    barMid.innerHTML = position
      ? `<span class="wide-only">Lesson </span><b>${position}</b> of ${LESSONS.length}`
      : n
        ? `<b>${n}</b> of ${LESSONS.length} done`
        : `${LESSONS.length} lessons`;
  }
  const cta = $<HTMLAnchorElement>('#cta');
  if (cta && LESSONS.length) {
    const go = up ?? LESSONS[0];
    const at = up ? stepOf(up) : 1;
    // with every lesson done, the papers are what comes next
    const after = !up ? cta.dataset.after : undefined;
    cta.href = after ? `${ROOT}papers/` : lessonUrl(go, at);
    cta.textContent = after
      ? after
      : !up
        ? 'Revisit lesson 1'
        : n === 0 && at === 1
          ? (cta.dataset.start ?? 'Start')
          : `Continue with lesson ${LESSONS.indexOf(up) + 1}`;
  }
}

function done(id: string): void {
  if (id && markDone(id)) paint();
}

/* ---------- lesson list ---------- */

/** what to give the focus back to when the list closes */
let opener: HTMLElement | null = null;

/** The list shows one track at a time, behind tabs. A course with one track has none. */
const tabs = $$('[role="tab"]', toc);

function selectTrack(tab: HTMLElement | undefined): void {
  if (!tab) return;
  for (const t of tabs) {
    t.setAttribute('aria-selected', String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
    const panel = document.getElementById(t.getAttribute('aria-controls') ?? '');
    if (panel) panel.hidden = t !== tab;
  }
}

function openToc(from: HTMLElement | null): void {
  const id = LESSONS.includes(current) ? current : nextUp();
  const track = $(`a[data-id="${id}"]`, toc)?.closest('.toc-track')?.id;
  selectTrack(current.startsWith('papers') ? tabs.at(-1) : (tabs.find((t) => t.getAttribute('aria-controls') === track) ?? tabs[0]));
  opener = from;
  toc.showModal();
  menuBtn?.setAttribute('aria-expanded', 'true');
}

/* ---------- which step: #3 is the third step of this page ---------- */

/**
 * Addresses from before every lesson had its own page were "#tokens" and "#tokens/3", on one page. They may be
 * saved or shared, and a few figures still link that way, so they keep working: on any page, such an address
 * leads to the lesson's own page. Returns true when the browser is on its way elsewhere.
 */
function oldAddress(hash: string): boolean {
  const old = /^([a-z][a-z0-9-]*)(?:\/([a-z0-9-]+))?(?:\/(\d+))?$/.exec(hash);
  if (!old) return false;
  const [, name, second, third] = old;
  const paper = name === 'papers';
  const key = paper ? (second ? `papers/${second}` : 'papers') : name;
  const step = Number(paper ? third : second) || 1;
  if (!paper && name !== 'home' && (!LESSONS.includes(name) || third)) return false;
  if (key === current) {
    // already on that page: only the step is news
    history.replaceState(null, '', '#' + step);
    return false;
  }
  location.replace(name === 'home' ? ROOT : paper ? `${ROOT}${key}/${step > 1 ? '#' + step : ''}` : lessonUrl(name, step));
  return true;
}

function route(first = false): void {
  if (!view || oldAddress(location.hash.slice(1))) return;
  $$('.check:is([data-check], [data-quiz])', view).forEach((host) => {
    if (host.dataset.on) return;
    host.dataset.on = '1';
    if (host.dataset.quiz) buildQuiz(host, done);
    else wireCheck(host, done);
  });
  const shown = show(view, Number(location.hash.slice(1)), 1, !first);
  if (view.classList.contains('lesson')) visit(current, shown);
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
  menuBtn?.addEventListener('click', () => openToc(menuBtn));
  $$('[data-open-toc]').forEach((b) => b.addEventListener('click', () => openToc(b)));
  toc.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target === toc || e.target.closest('a, .toc-close')) toc.close();
    const tab = e.target.closest<HTMLElement>('[role="tab"]');
    if (tab) selectTrack(tab);
  });
  toc.addEventListener('keydown', (e) => {
    const at = tabs.indexOf(e.target as HTMLElement);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (at < 0 || !step) return;
    e.preventDefault();
    const tab = tabs[(at + step + tabs.length) % tabs.length];
    selectTrack(tab);
    tab.focus();
  });
  toc.addEventListener('close', () => {
    menuBtn?.setAttribute('aria-expanded', 'false');
    opener?.focus({ preventScroll: true });
  });
  view?.addEventListener('click', async (event) => {
    const choice = (event.target as Element).closest<HTMLButtonElement>('[data-maths-case-inline]');
    if (choice) {
      const figure = choice.closest('.maths-inline')!;
      const selected = choice.dataset.mathsCaseInline!;
      figure.querySelectorAll<HTMLButtonElement>('[data-maths-case-inline]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button === choice));
      });
      figure.querySelectorAll<HTMLElement>('[data-maths-result]').forEach((result) => {
        result.hidden = result.dataset.mathsResult !== selected;
      });
      figure.querySelector<HTMLButtonElement>('[data-maths]')!.dataset.case = selected;
      return;
    }
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-maths]');
    if (!button) return;
    try {
      const { openMaths } = await import('./maths');
      if (button.getClientRects().length && !document.querySelector('dialog[open]')) await openMaths(current, button);
    } catch {
      button.textContent = 'Retry';
      button.setAttribute('aria-label', 'Retry loading the worked example');
    }
  });
  wireTheme();
  wireSteps(done);
  window.addEventListener('hashchange', () => route());
  route(true);
}
