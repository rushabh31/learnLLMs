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
const byId = new Map(LESSONS.map((l) => [l.id, l]));
/** the one view of this page, and the name its progress is kept under ('home', a lesson id, 'papers', 'papers/<id>') */
const view = $('.view');
const current = view?.dataset.key ?? 'home';
/** the way from this page to the top of the site: './', '../' or '../../' */
const ROOT = document.documentElement.dataset.root ?? './';
const lessonUrl = (id: string, step = 1): string => `${ROOT}lessons/${id}/${step > 1 ? '#' + step : ''}`;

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
    // with every lesson done, the papers are what comes next
    const after = !up ? cta.dataset.after : undefined;
    cta.href = after ? `${ROOT}papers/` : lessonUrl(go.id, at);
    cta.textContent = after
      ? after
      : !up
        ? 'Revisit lesson 1'
        : n === 0 && at === 1
          ? (cta.dataset.start ?? 'Start')
          : `Continue with lesson ${up.n}`;
  }
}

function done(id: string): void {
  if (id && markDone(id)) paint();
}

/* ---------- lesson list ---------- */

/** what to give the focus back to when the list closes */
let opener: HTMLElement | null = null;

/** The list shows one track at a time, behind tabs. A course with one track has none. */
const tabs = toc ? $$('[role="tab"]', toc) : [];

function selectTrack(tab: HTMLElement | undefined): void {
  if (!tab) return;
  for (const t of tabs) {
    t.setAttribute('aria-selected', String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
    const panel = document.getElementById(t.getAttribute('aria-controls') ?? '');
    if (panel) panel.hidden = t !== tab;
  }
}

function openToc(open: boolean, from: HTMLElement | null = menuBtn): void {
  const was = toc?.classList.contains('open');
  if (open && toc) {
    // it opens on the track of this lesson, or of the one that is up next
    const id = byId.has(current) ? current : nextUp()?.id;
    const track = id ? $(`a[data-id="${id}"]`, toc)?.closest('.toc-track')?.id : undefined;
    selectTrack(tabs.find((t) => t.getAttribute('aria-controls') === track) ?? tabs[0]);
  }
  toc?.classList.toggle('open', open);
  menuBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
  document.documentElement.classList.toggle('toc-open', open);
  if (open) {
    opener = from;
    $('.toc-close', toc ?? document)?.focus();
  } else if (was) opener?.focus({ preventScroll: true });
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
  if (!paper && name !== 'home' && (!byId.has(name) || third)) return false;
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
  menuBtn?.addEventListener('click', () => openToc(!toc?.classList.contains('open')));
  $$('[data-open-toc]').forEach((b) => b.addEventListener('click', () => openToc(true, b)));
  toc?.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('a, .toc-close')) openToc(false);
    const tab = e.target.closest<HTMLElement>('[role="tab"]');
    if (tab) selectTrack(tab);
  });
  toc?.addEventListener('keydown', (e) => {
    const at = tabs.indexOf(e.target as HTMLElement);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (at < 0 || !step) return;
    e.preventDefault();
    const tab = tabs[(at + step + tabs.length) % tabs.length];
    selectTrack(tab);
    tab.focus();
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
