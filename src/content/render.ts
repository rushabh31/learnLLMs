/**
 * Turns the Course object into HTML: one page for the start, one for every lesson, one for the list of papers
 * and one for every paper. Runs at build time, so the words of a page are in its file before any script loads.
 * The browser code (src/app) only adds behaviour: steps, progress, the check questions and the visuals.
 *
 * Links between pages are written with the marker %root% ("%root%lessons/tokens/"). The plugin replaces it with
 * the way from each page up to the top of the site ("./", "../" or "../../"), so the site works from any folder.
 */
import { Marked } from 'marked';
import { trackOf, type Course, type Lesson, type Paper } from './load';
import { countable, endpoints, mathsNumber, type Topic } from './maths';
import { SECTIONS, SECTION_TITLES, type Block, type Question, type Source } from './schema';
import { toPaperSteps, toSteps, type Solo, type Step } from './steps';

const marked = new Marked({ gfm: true, breaks: false });

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON = {
  menu: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h7" /></svg>',
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>',
  back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3.5L5 8l4.5 4.5" /></svg>',
  sun: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1.75M8 12.75v1.75M1.5 8h1.75M12.75 8h1.75M3.4 3.4l1.25 1.25M11.35 11.35l1.25 1.25M12.6 3.4l-1.25 1.25M4.65 11.35L3.4 12.6" /></svg>',
  moon: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.25 9.6A5.75 5.75 0 0 1 6.4 2.75a5.75 5.75 0 1 0 6.85 6.85z" /></svg>',
} as const;

/** The three depths a page can be read at: the name on the pager button, and what it adds. */
const DEPTHS = [
  ['Idea', 'See what changes, in plain words'],
  ['Closer', 'Follow the steps and work through numbers'],
  ['In full', 'Trace the maths and try a worked example'],
] as const;

const depthButton = `<button class="pg-depth" type="button" popovertarget="depth" data-depth="1" aria-label="Depth: ${DEPTHS[0][0]}"><i aria-hidden="true"><b></b><b></b><b></b></i><span>${DEPTHS[0][0]}</span></button>`;
const depthPopover = `<div id="depth" popover class="about depth-pop" role="dialog" aria-labelledby="depth-h">
    <h2 id="depth-h">How far would you like to go?</h2>
    <div class="depth-opts" role="radiogroup" aria-labelledby="depth-h">${DEPTHS.map(([name, what], k) => `<button type="button" role="radio" aria-checked="${!k}" data-depth="${k + 1}"><b>${name}</b><span>${what}</span></button>`).join('')}</div>
    <p class="depth-note">Your choice is kept for every lesson and paper. You can change it at any step.</p>
  </div>`;

export const ROOT = '%root%';
/** Where a lesson and a paper live, from the top of the site. */
export const lessonPath = (id: string): string => `lessons/${id}/`;
export const paperPath = (id: string): string => `papers/${id}/`;
export const PAPERS_PATH = 'papers/';

export interface PageOut {
  /** the folder of the page from the top of the site, with a closing slash; '' is the start page */
  path: string;
  /** the browser tab */
  title: string;
  /** the name of the page alone, for link previews */
  name: string;
  /** plain text, 200 characters at most */
  description: string;
  type: 'website' | 'article';
  /** which tab of the top bar the page belongs to */
  section: 'course' | 'papers';
  /** the one view of this page */
  view: string;
}

export interface Rendered {
  /** the same on every page */
  shared: {
    site: string;
    /** the lesson list */
    toc: string;
    /** one tick per lesson in the top bar */
    segs: string;
    icons: typeof ICON;
    /** there is a list of papers, so the top bar has its two tabs */
    papers: boolean;
  };
  pages: PageOut[];
}

const ENTITY: Record<string, string> = { nbsp: ' ', quot: '"', '#39': "'", lt: '<', gt: '>', amp: '&' };

/** Rendered inline HTML -> plain words for a description, cut at a word. Underscores stay: "___" is the blank. */
export function plain(html: string, max = 200): string {
  const t = html
    .replace(/\s*\[\[[^\]]*\]\]|<[^>]*>/g, '')
    .replace(/&(nbsp|quot|#39|lt|gt|amp);/g, (_all, e: string) => ENTITY[e])
    .replace(/\s+/g, ' ')
    .trim();
  return t.length <= max ? t : t.slice(0, t.lastIndexOf(' ', max - 1)).replace(/[,;:]$/, '') + '…';
}

export function renderCourse(course: Course): Rendered {
  const { meta, home, lessons, papers, papersPage, vars } = course;
  const lessonIds = new Set(lessons.map((l) => l.id));
  /** the sources of the paper being written; [[name]] in its text points into this */
  let sources: Record<string, Source> | null = null;

  /** "#tokens", "#tokens/3", "#home", "#papers", "#papers/<id>": the short way content links to another page. */
  const pageLink = (hash: string): string | null => {
    const [a, b, c] = hash.split('/');
    const at = (n: string | undefined): string => (n && /^\d+$/.test(n) ? '#' + n : '');
    if (a === 'home') return ROOT;
    if (a === 'papers') return ROOT + (b ? paperPath(b) + at(c) : PAPERS_PATH);
    return lessonIds.has(a) ? ROOT + lessonPath(a) + at(b) : null;
  };

  /** Inline markdown -> HTML, with {{vars}} filled in and ==highlight== turned into <mark>. */
  const inline = (md: string): string => {
    const filled = md.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (all, name: string) => vars[name] ?? all);
    const html = marked.parseInline(filled.trim().replace(/\s*\n\s*/g, ' ')) as string;
    return html
      .replace(/==(.+?)==/g, '<mark>$1</mark>')
      .replace(/<a href="(https?:[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener"')
      .replace(/<a href="#([^"]+)"/g, (all, hash: string) => (pageLink(hash) ? `<a href="${pageLink(hash)}"` : all))
      .replace(/\s*\[\[([a-z0-9-]+)\]\]([.,;:]?)/g, (all, name: string, stop: string) => {
        const src = sources?.[name];
        const chip = src ? `<button class="src" type="button" popovertarget="src-${name}">${esc(src.where)}</button>` : '';
        // [[ours]] marks a number of our own model for the content check, and shows nothing.
        // A full stop after a chip is tied to it: alone, it would wrap onto a line of its own.
        return src ? ' ' + (stop ? `<span class="src-end">${chip}${stop}</span>` : chip) : name === 'ours' ? stop : all;
      });
  };
  const paragraphs = (md: string, attr = '', end = ''): string =>
    md
      .trim()
      .split(/\n\s*\n/)
      .map((p, i, all) => `<p ${attr}>${inline(p)}${i === all.length - 1 ? end : ''}</p>`)
      .join('\n');
  const two = (n: number): string => String(n).padStart(2, '0');
  const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
  const pillText = (l: Lesson): string => `Lesson ${l.n} · ${esc(l.title)}`;
  const lessonOf = (id: string): Lesson => lessons.find((l) => l.id === id)!;
  const needsOf = (p: Pick<Paper, 'needs'>): Lesson[] => p.needs.map(lessonOf).sort((a, b) => a.n - b.n);
  const needsRow = (needs: readonly Lesson[]): string =>
    needs.length
      ? `<p class="needs">Easier after ${needs.map((l) => `<a class="pill" href="${ROOT}${lessonPath(l.id)}">${pillText(l)}</a>`).join('')}</p>`
      : '';

  const mathsButton = (topic: number | 'intro', title?: string, label = topic === 'intro' ? 'Maths' : 'Work it out'): string => {
    const name = title && title !== label ? `${label} · ${title}` : label;
    return `<button class="maths-launch" type="button" data-maths="${topic}" aria-haspopup="dialog" aria-label="${esc(name)}">${esc(label)} ↗</button>`;
  };

  const mathsFigure = (topic: Topic, index: number): string => {
    const pair = endpoints(topic);
    if (!pair) return mathsButton(index, topic.title);
    const values = pair.map((step) => step[3]!);
    const max = Math.max(...values.map(Math.abs)) || 1;
    const signed = values.some((value) => value < 0);
    const tiles = countable(topic.unit, max, values);
    const rows = topic.cases
      .map(({ label }, i) => {
        const v = values[i];
        const track = tiles
          ? `<span class="mi-tiles">${Array.from({ length: max }, (_, j) => `<i${j < v ? ' class="filled"' : ''}></i>`).join('')}</span>`
          : `<span class="mi-track${signed ? ' signed' : ''}"><i style="--length:${(Math.abs(v) / max) * (signed ? 50 : 100)}%;--start:${signed ? 50 + Math.min(0, (v / max) * 50) : 0}%"></i></span>`;
        return `<button type="button" data-maths-case-inline="${i}" aria-pressed="${!i}" aria-label="${esc(`${label}, ${mathsNumber.format(v)} ${topic.unit}`)}"><span>${esc(label)} <b>${mathsNumber.format(v)}</b></span>${track}</button>`;
      })
      .join('');
    const outcomes = pair
      .map((step, i) => `<span data-maths-result="${i}"${i ? ' hidden' : ''}>${esc(step[1] || step[0])}</span>`)
      .join('');
    return `<div class="maths-inline" aria-label="${esc(topic.title)}">
      <div class="mi-caption"><strong>${esc(topic.title)}</strong><span>${esc(topic.unit)}</span></div>
      <div class="mi-cases" role="group" aria-label="Choose a case">${rows}</div>
      <div class="mi-summary"><span role="status">${outcomes}</span>${mathsButton(index, topic.title)}</div>
    </div>`;
  };

  /* ---------- blocks ---------- */

  const question = (q: Question, lessonId: string, b: string): string => `
<div class="check" data-check="${lessonId}" data-answer="${q.answer - 1}" data-hints="${esc(JSON.stringify(q.hints?.map(inline) ?? []))}" ${b}>
  <p class="ck">Check yourself</p>
  <p class="cq">${inline(q.question)}</p>
  <div class="co">${q.options.map((o) => `<button type="button">${inline(o)}</button>`).join('')}</div>
  <p class="cw" aria-live="polite" data-why="${esc(inline(q.why))}"></p>
</div>`;

  const recap = (upTo: Lesson, part: number, b: string): string => `
<div class="recap" ${b}>${lessons
    .filter((l) => l.n < upTo.n && l.part === part)
    .map(
      (l) =>
        `<a href="${ROOT}${lessonPath(l.id)}"><span class="n">${two(l.n)}</span><span><b>${inline(l.recap?.title ?? l.title)}</b><span>${inline(l.recap?.text ?? l.takeaway ?? l.subtitle)}</span></span></a>`,
    )
    .join('\n')}</div>`;

  /** One block as HTML. `b` is its data-b attribute, which the browser tests use to prove no block is lost. */
  const block = (x: Block | Solo, lesson: Lesson | null, b: string, figure = '', related = ''): string => {
    switch (x.type) {
      case 'text':
        return paragraphs(x.md, b, related) + figure;
      case 'heading':
        return `<h2 ${b}>${inline(x.md)}</h2>`;
      case 'visual':
        return `<div data-fig="${x.name}" data-src="${course.visuals[x.name]}"${x.props ? ` data-props="${esc(JSON.stringify(x.props))}"` : ''} ${b}></div>`;
      case 'formula':
        return `<div class="maths-equation"><div class="formula" ${b}>${x.md
          .trim()
          .split('\n')
          .map((line) => inline(line))
          .join('<br>')}</div>${figure}</div>`;
      case 'list':
        return `<ul ${b}>${x.items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`;
      case 'recap':
        return 'part' in x && lesson ? recap(lesson, x.part, b) : '';
      case 'quiz': {
        const data = {
          completes: x.quiz.completes ?? lesson?.id ?? '',
          goodFrom: x.quiz.good_from,
          results: Object.fromEntries(Object.entries(x.quiz.results).map(([k, v]) => [k, inline(v)])),
          topics: x.quiz.topics?.map((id) => {
            const l = lessonOf(id);
            return l ? { title: l.title, href: ROOT + lessonPath(id) } : null;
          }),
          questions: x.quiz.questions.map((q) => ({
            q: inline(q.question),
            o: q.options.map(inline),
            a: q.answer - 1,
            why: inline(q.why),
            hints: q.hints?.map(inline),
          })),
        };
        return `<div class="check quiz" data-quiz="${esc(JSON.stringify(data))}" ${b}></div>`;
      }
      case 'html':
        return `<div ${b}>${x.html}</div>`;
    }
  };

  /* ---------- a lesson or a paper, as a row of steps ---------- */

  interface Doc {
    /** the id of the view, and the start of every data-b on it */
    id: string;
    /** the name progress is kept under: a lesson's id, or "papers/<id>" */
    key: string;
    cls: string;
    heading: string;
    lead: string;
    /** what sits under the lead on the first screen */
    where: string;
    takeaway?: string;
    more: Lesson['more'];
    check?: Question;
    lesson: Lesson | null;
    steps: Step[];
    maths?: Topic[];
    /** where Back leads from the first screen, and Continue from the last */
    prev: string;
    next: string;
    nextLabel: string;
    /** added after the steps, inside the view */
    extra?: string;
    watchFigure?: string;
  }

  const stepsView = (d: Doc): string => {
    let n = 0;
    let maths = 0;
    const topics = d.maths ?? d.lesson?.maths ?? [];
    const formulaTopics = topics.filter((topic) => !topic.anchor);
    const exampleFor = (x: Block): string => {
      const topic =
        x.type === 'formula'
          ? formulaTopics[maths++]
          : x.type === 'text'
            ? topics.find(({ anchor }) => anchor && x.md.startsWith(anchor))
            : undefined;
      return topic ? mathsFigure(topic, topics.indexOf(topic)) : '';
    };
    const relatedMaths = (x: Block): string => {
      if (x.type !== 'text') return '';
      const i = topics.findIndex(({ related }) => related?.some((prefix) => x.md.startsWith(prefix)));
      return i < 0 ? '' : mathsButton(i, topics[i].title, topics[i].title);
    };
    const b = (): string => `data-b="${d.id}-${++n}"`;
    const deeper = d.more
      .map((m) => {
        const at = d.steps.findIndex((s) => s.optional && s.label === m.title);
        return at < 0 ? '' : `<a href="#${at + 1}">${inline(m.title)}${m.hint ? `<small>${inline(m.hint)}</small>` : ''}</a>`;
      })
      .join('');
    const inside = (s: Step): string => {
      switch (s.kind) {
        case 'intro':
          return `
      <h1>${inline(d.heading)}</h1>
      <p class="lead" ${b()}>${inline(d.lead)}</p>
      ${d.where}`;
        case 'take':
          return `
      ${d.takeaway ? `<div class="take" ${b()}><b>In one line</b><p>${inline(d.takeaway)}</p></div>` : ''}
      ${deeper ? `<p class="deeper"><span>Go deeper, if you like:</span>${deeper}</p>` : ''}`;
        case 'check':
          return d.check ? question(d.check, d.key, b()) : '';
        default:
          return [
            s.label && !(d.watchFigure && s.fig?.name === d.watchFigure && !s.text.length)
              ? `<p class="opt">${s.level === 3 ? 'In full · ' : s.level === 2 ? 'Closer · ' : ''}${inline(s.label)}</p>`
              : '',
            ...s.text.map((x) => block(x, d.lesson, b(), exampleFor(x), relatedMaths(x))),
            s.solo ? block(s.solo, d.lesson, b()) : '',
          ].join('\n');
      }
    };
    // on a paper the marks are grouped by part: a step that starts a new part says so, for the script that redraws them
    const starts = (s: Step, before: Step | undefined): boolean =>
      d.cls.includes('paper') && !!before && s.kind + s.label !== before.kind + before.label;
    const html = d.steps
      .map((s, k) => {
        const concept = s.kind === 'intro' ? d.lesson?.concept : undefined;
        const text = inside(s);
        return `
    <section id="${k + 1}" class="step${k ? '' : ' on'}" tabindex="-1" data-step="${k + 1}" data-kind="${s.kind}" data-level="${s.level}"${starts(s, d.steps[k - 1]) ? ' data-group' : ''}${s.optional ? ' data-optional' : ''}${s.deep ? ' data-deep' : ''}${s.fig?.wide ? ' data-wide' : ''}>
      ${text.trim() ? `<div class="step-text">${text}</div>` : ''}
      ${s.fig ? `<div class="step-fig">${block(s.fig, d.lesson, b())}</div>` : ''}
      ${
        concept
          ? `<div class="step-fig">
        <div data-concept-visual="${esc(JSON.stringify(concept))}"></div>
        <noscript><p><b>How it works · Illustration</b></p><p>${esc(concept.prediction)}</p><p>${esc(concept.frames[2].caption)}</p></noscript>
      </div>`
          : ''
      }
    </section>`;
      })
      .join('');
    const main = d.steps.filter((s) => !s.optional);
    const marks = main.map((s, k) => (starts(s, main[k - 1]) ? '<i data-part></i>' : '<i></i>'));
    const parts = marks.filter((m) => m !== '<i></i>').length;
    return `
<section class="view ${d.cls} on" id="${d.id}" data-steps="${d.steps.length}" data-key="${d.key}" data-prev="${d.prev}" data-next="${d.next}" data-next-label="${esc(d.nextLabel)}">
  <div class="stage">${html}
  </div>
  <nav class="pager" aria-label="Steps of this page">
    <a class="pg-back btn ghost" href="${d.prev}" aria-label="Back">${ICON.back}<span>Back</span></a>
    ${depthButton}
    <span class="pg-pos" aria-hidden="true" style="--n:${main.length};--p:${parts}">${marks.join('')}</span>
    <span class="pg-count" aria-hidden="true">1/${main.length}</span>
    <span class="pg-n" aria-live="polite">Step 1 of ${main.length}</span>
    <a class="pg-next btn go" href="${d.steps.length > 1 ? '#2' : d.next}">Continue</a>
  </nav>
  ${depthPopover}
  <noscript><p class="noscript-next"><a href="${d.next}">${esc(d.nextLabel)}</a></p></noscript>${d.extra ?? ''}
</section>`;
  };

  const lessonView = (l: Lesson, i: number): string => {
    const part = meta.parts[l.part];
    const prev = lessons[i - 1];
    const next = lessons[i + 1];
    const pipeline = part.pipeline
      .map((name, k) => {
        const cls = l.focus ? (k >= l.focus[0] && k <= l.focus[1] ? 'on' : k < l.focus[0] ? 'was' : '') : '';
        return `<li${cls ? ` class="${cls}"` : ''}${cls === 'on' ? ' aria-current="step"' : ''}><span>${esc(name)}</span></li>`;
      })
      .join('');
    return stepsView({
      id: l.id,
      key: l.id,
      cls: 'lesson',
      heading: l.heading,
      lead: l.lead,
      where: `<div class="where">
        <p class="where-t">Lesson ${l.n} <span>Part ${l.part + 1}, ${esc(lower(part.title))}</span>${l.hasMaths ? mathsButton('intro') : ''}</p>
        <ol class="map" aria-label="Where this lesson sits in the pipeline">${pipeline}</ol>
        ${needsRow(needsOf(l))}
      </div>`,
      takeaway: l.takeaway,
      more: l.more,
      check: l.check,
      lesson: l,
      steps: toSteps(l, course),
      prev: ROOT + (prev ? lessonPath(prev.id) : ''),
      // after the last lesson come the papers, when there are any
      next: ROOT + (next ? lessonPath(next.id) : papersPage ? PAPERS_PATH : ''),
      nextLabel: next ? `Next: ${next.title}` : papersPage ? `Next: ${lower(papersPage.title)}` : 'Back to the start',
    });
  };

  /* ---------- a paper ---------- */

  const byline = (p: Paper): string => {
    const a = p.paper.authors;
    const last = (name: string): string => name.trim().split(/\s+/).at(-1)!;
    const who = a.length === 1 ? a[0] : a.length === 2 ? `${last(a[0])} and ${last(a[1])}` : `${last(a[0])} and ${a.length - 1} others`;
    return `${who}, ${p.paper.year}`;
  };

  const paperView = (p: Paper): string => {
    sources = p.sources;
    try {
      const needs = needsOf(p);
      const steps = toPaperSteps(p);
      const mathsStep = steps.findIndex((s) => s.optional && s.label === 'The maths, gently') + 1;
      const translation = p.id === 'attention-is-all-you-need';
      const watch = p.watch;
      const watchStep = watch ? steps.findIndex((s) => !s.optional && s.fig?.name === watch.visual) + 1 : 0;
      const preview = translation
        ? '<span class="watch-map"><span>The cat sleeps <b>→ Reader → Memory</b></span><span><mark>Die ___</mark> <b>→ Writer → Next word</b></span></span>'
        : '';

      const popovers = Object.entries(p.sources)
        .map(
          ([name, src]) => `
  <div id="src-${name}" popover class="about src-pop" role="dialog" aria-labelledby="src-${name}-w" aria-describedby="src-${name}-q">
    <p class="src-w" id="src-${name}-w">${esc(src.where)} ${src.summary ? '· Paraphrase' : '· Quotation'}</p>
    ${src.quote ? `<blockquote id="src-${name}-q">${esc(src.quote)}</blockquote>` : `<p id="src-${name}-q">${esc(src.summary ?? '')}</p>`}
    <p><a href="${esc(src.url ?? p.paper.url)}" target="_blank" rel="noopener">${src.url ? 'Open the source' : 'Open the paper'}</a></p>
    <button class="btn" type="button" popovertarget="src-${name}" popovertargetaction="hide" autofocus>Close</button>
  </div>`,
        )
        .join('');
      return stepsView({
        id: p.id,
        key: `papers/${p.id}`,
        cls: 'lesson paper',
        maths: p.maths,
        heading: p.heading,
        lead: p.lead,
        where: `<div class="where">
        <p class="where-t">Paper <span><a href="${esc(p.paper.url)}" target="_blank" rel="noopener">${inline(p.title)}</a>. ${esc(byline(p))}</span>${p.maths?.length ? mathsButton('intro', undefined, 'Worked examples') : ''}</p>
        <ol class="map" aria-label="The parts of this page">${SECTIONS.map((k) => `<li><a href="#${steps.findIndex((s) => s.kind === 'body' && s.label === SECTION_TITLES[k]) + 1}">${esc(lower(SECTION_TITLES[k]))}</a></li>`).join('')}${mathsStep ? `<li><a href="#${mathsStep}">Maths</a></li>` : ''}</ol>
        ${needsRow(needs)}
        ${watch && watchStep ? `<a class="paper-watch" href="#${watchStep}">${preview}<b>${esc(watch.label)} →</b></a>` : ''}
      </div>`,
        takeaway: p.takeaway,
        more: p.more,
        check: p.check,
        lesson: null,
        steps,
        prev: ROOT + PAPERS_PATH,
        next: ROOT + PAPERS_PATH,
        nextLabel: 'All papers',
        extra: popovers,
        watchFigure: watch?.visual,
      });
    } finally {
      sources = null;
    }
  };

  const yearRange = (first: number, last: number): string => (first === last ? String(first) : `${first}–${last}`);

  /* ---------- the papers shelf, with two cards or up to six planned rows per screen ---------- */

  const papersList = (page: NonNullable<Course['papersPage']>): string => {
    let n = 0;
    const b = (): string => `data-b="papers-${++n}"`;
    const groups: { label: string; name: string; html: string }[] = [];
    for (let i = 0; i < papers.length; i += 2) {
      const pair = papers.slice(i, i + 2);
      const firstYear = pair[0].paper.year;
      const lastYear = pair.at(-1)!.paper.year;
      const range = yearRange(firstYear, lastYear);
      const html = pair
        .map((p) => {
          const pills = needsOf(p)
            .map((l) => `<span class="pill">${pillText(l)}</span>`)
            .join('');
          return `<a href="${ROOT}${paperPath(p.id)}" data-id="papers/${p.id}" ${b()}><span class="t">${inline(p.title)}</span><span class="by">${esc(byline(p))}</span><span class="s">${inline(p.subtitle)}</span>${pills ? `<span class="pills">${pills}</span>` : ''}<span class="d"></span></a>`;
        })
        .join('');
      groups.push({
        label:
          firstYear !== lastYear && Math.floor(firstYear / 100) === Math.floor(lastYear / 100)
            ? `${firstYear}–${String(lastYear).slice(-2)}`
            : range,
        name: `Papers from ${range}`,
        html: `<div class="plist">${html}</div>`,
      });
    }
    for (let i = 0; i < page.planned.length; i += 6) {
      const html = page.planned
        .slice(i, i + 6)
        .map((x) => {
          const l = lessonOf(x.lesson);
          return `<li ${b()}><span class="y">${x.year}</span><span class="t">${esc(x.name)}</span><span class="pill quiet" title="${esc(l.title)}">Lesson ${l.n}</span></li>`;
        })
        .join('');
      const label = page.planned.length <= 6 ? 'Planned' : `Planned ${i / 6 + 1}`;
      groups.push({ label, name: label, html: `<h2 class="shelf-h">Planned next</h2><ul class="planned">${html}</ul>` });
    }
    return `
<section class="view papers on" id="papers" data-key="papers">
  <div class="stage"><div class="step on" tabindex="-1" data-kind="index">
    <div class="step-text">
      <h1>${inline(page.heading)}</h1>
      <p class="lead" ${b()}>${inline(page.lead)}</p>
      ${depthButton}
    </div>
    <div class="shelf" role="group" aria-label="Paper list pages">
      ${groups.length < 2 ? (groups[0]?.html ?? '') : groups.map((g, i) => `<span class="shelf-choice"><input type="radio" name="shelf" id="shelf-${i}" aria-label="${g.name}"${i ? '' : ' checked'}><label for="shelf-${i}">${g.label}</label></span><div class="shelf-page">${g.html}</div>`).join('')}
    </div>
  </div></div>
  ${depthPopover}
</section>`;
  };

  /* ---------- shared contents ---------- */

  const statuses =
    '<span class="d"><span class="sr-only"> Completed</span></span><span class="up"><span class="sr-only"> Up next</span></span>';
  const row = (l: Lesson): string =>
    `<a href="${ROOT}${lessonPath(l.id)}" data-id="${l.id}"><span class="n">${two(l.n)}</span><span class="t">${esc(l.title)}${statuses}</span></a>`;

  const tracks = [...new Set(meta.parts.map((_, pi) => trackOf(meta, pi)))];
  const panels = tracks.map((track) => ({
    label: track,
    html: meta.parts
      .map((p, pi) =>
        trackOf(meta, pi) === track
          ? `<section class="toc-part"><h3><span>Part ${pi + 1}</span>${esc(p.title)}</h3><div class="toc-rows">${lessons
              .filter((l) => l.part === pi)
              .map(row)
              .join('')}</div></section>`
          : '',
      )
      .join(''),
  }));
  if (papers.length && papersPage) {
    const published = papers
      .map(
        (p) =>
          `<a href="${ROOT}${paperPath(p.id)}" data-id="papers/${p.id}"><span class="n">${p.paper.year}</span><span class="t">${esc(p.topic ?? p.title)}${p.topic && p.topic !== p.title ? `<span class="sr-only"> · ${esc(p.title)}</span>` : ''}${statuses}</span></a>`,
      )
      .join('');
    const planned = papersPage.planned.map((x) => `<li><span class="n">${x.year}</span>${esc(x.name)}</li>`).join('');
    panels.push({
      label: 'Papers',
      html: `<section class="toc-part"><h3>${yearRange(papers[0].paper.year, papers.at(-1)!.paper.year)} <a href="${ROOT}${PAPERS_PATH}">All papers</a></h3><div class="toc-rows toc-papers">${published}</div></section>
      ${planned ? `<section class="toc-part"><h3>Planned next</h3><ul class="toc-planned">${planned}</ul></section>` : ''}`,
    });
  }
  const close = `<button class="toc-close" type="button" aria-label="Close contents" autofocus>${ICON.close}</button>`;
  const toc =
    panels.length === 1
      ? `<div class="toc-top"><b>${inline(home.journey.heading)}</b>${close}</div>${panels[0].html}`
      : `<div class="toc-top"><span class="toc-tabs" role="tablist" aria-label="Contents">${panels.map(({ label }, k) => `<button type="button" role="tab" aria-selected="${!k}" tabindex="${k ? -1 : 0}" aria-controls="toc-${k}" id="toc-t${k}">${esc(label)}</button>`).join('')}</span>${close}</div>
${panels.map(({ label, html }, k) => `<div class="toc-track" id="toc-${k}" role="tabpanel" aria-labelledby="toc-t${k}"${label === 'Papers' && k === tracks.length ? ' data-papers' : ''}${k ? ' hidden' : ''}>${html}</div>`).join('')}`;

  /* ---------- the start page ---------- */

  const homeView = `
<section class="view home on" id="home" data-key="home">
  <div class="stage"><div class="step on" tabindex="-1" data-kind="home">
    <div class="step-text hero-copy">
      <h1>${inline(home.heading)}</h1>
      <p class="hero-lede" data-b="home-1">${inline(home.lead)}</p>
      <div class="cta-row">
        <a class="btn go big-btn" id="cta" href="${ROOT}${lessons[0] ? lessonPath(lessons[0].id) : ''}" data-start="${esc(home.start_label)}"${papersPage ? ` data-after="${esc(papersPage.title)}"` : ''}>${esc(home.start_label)}</a>
        <div class="hero-links">
          <button class="lk" type="button" data-open-toc>Lessons</button>
          <button class="lk" type="button" popovertarget="about">About</button>
        </div>
      </div>
    </div>
    <div class="step-fig">
      <div class="demo">
        <div class="demo-h">
          <div><span class="live">${inline(home.demo.label)}</span><p>Tap the words with arrows</p></div>
          ${depthButton}
        </div>
        <div data-fig="${home.demo.visual}" data-src="${course.visuals[home.demo.visual]}"></div>
      </div>
    </div>
  </div></div>
  ${depthPopover}
  <div id="about" popover class="about">
    <h2>About this course</h2>
    ${home.about ? paragraphs(home.about) : ''}
    ${home.facts.length ? `<ul class="facts">${home.facts.map((f) => `<li><b>${inline(f.value)}</b> ${inline(f.label)}</li>`).join('')}</ul>` : ''}
    <p>${inline(home.journey.text)}</p>
    <p class="colophon">${inline(home.colophon)}</p>
    <button class="btn" type="button" popovertarget="about" popovertargetaction="hide">Close</button>
  </div>
  <noscript>
    ${tracks
      .map(
        (t, k) =>
          `${k ? `<h2 class="noscript-h">${esc(t)}</h2>` : ''}<ol class="noscript-list">${lessons
            .filter((l) => trackOf(meta, l.part) === t)
            .map((l) => `<li><a href="${ROOT}${lessonPath(l.id)}">${l.n}. ${esc(l.title)}</a></li>`)
            .join('')}</ol>`,
      )
      .join('\n')}
    ${papersPage ? `<p class="noscript-next"><a href="${ROOT}${PAPERS_PATH}">${esc(papersPage.title)}</a></p>` : ''}
  </noscript>
</section>`;

  const site = meta.title;
  const pages: PageOut[] = [
    {
      path: '',
      title: site,
      name: site,
      description: plain(inline(meta.description), 320),
      type: 'website',
      section: 'course',
      view: homeView,
    },
    ...lessons.map((l, i): PageOut => ({
      path: lessonPath(l.id),
      title: `${l.n}. ${l.title} · ${site}`,
      name: `${l.title}: ${lower(l.subtitle)}`,
      description: plain(inline(l.lead)),
      type: 'article',
      section: 'course',
      view: lessonView(l, i),
    })),
    ...(papersPage
      ? [
          {
            path: PAPERS_PATH,
            title: `${papersPage.title} · ${site}`,
            name: papersPage.title,
            description: plain(inline(papersPage.lead)),
            type: 'website' as const,
            section: 'papers' as const,
            view: papersList(papersPage),
          },
        ]
      : []),
    ...papers.map((p): PageOut => ({
      path: paperPath(p.id),
      title: `${p.title}, explained · ${site}`,
      name: `${p.title}, explained`,
      description: plain(inline(p.lead)),
      type: 'article',
      section: 'papers',
      view: paperView(p),
    })),
  ];
  // the first tick of a new track stands a little apart
  const segs = lessons
    .map((l, i) => (i && trackOf(meta, l.part) !== trackOf(meta, lessons[i - 1].part) ? '<i data-track></i>' : '<i></i>'))
    .join('');
  return { shared: { site, toc, segs, icons: ICON, papers: !!papersPage }, pages };
}

/**
 * The finished page: the slots of index.html filled in, and every address made to work from this page's folder.
 * `siteUrl` is the public address of the site ("https://example.org/"); without it the tags that need a full
 * address (canonical, og:url, og:image) are left out. `hasCard` says public/card.png exists; without it there is
 * no picture to point to.
 */
export function fillPage(shell: string, r: Rendered, page: PageOut, siteUrl = '', hasCard = false): string {
  const root = page.path ? '../'.repeat(page.path.split('/').length - 1) : './';
  const url = siteUrl ? siteUrl.replace(/\/?$/, '/') : '';
  const head = [
    ...(page.view.includes('class="maths-inline"') ? [`<link rel="stylesheet" href="${ROOT}maths-inline.css" />`] : []),
    `<meta property="og:site_name" content="${esc(r.shared.site)}" />`,
    `<meta property="og:type" content="${page.type}" />`,
    `<meta property="og:title" content="${esc(page.name)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta name="twitter:card" content="${url && hasCard ? 'summary_large_image' : 'summary'}" />`,
    ...(url
      ? [
          `<link rel="canonical" href="${url}${page.path}" />`,
          `<meta property="og:url" content="${url}${page.path}" />`,
          ...(hasCard ? [`<meta property="og:image" content="${url}card.png" />`] : []),
        ]
      : []),
  ].join('\n    ');
  // the tab of the page's section is marked; it is the page itself only on the start page and the list
  const tab = (section: PageOut['section'], path: string, label: string): string =>
    `<a href="${ROOT}${path}"${section === page.section ? ` aria-current="${page.path === path ? 'page' : 'true'}"` : ''}>${label}</a>`;
  const slots: Record<string, string> = {
    section: page.section,
    tabs: r.shared.papers
      ? `<nav class="tabs" aria-label="Sections">${tab('course', '', 'Course')}${tab('papers', PAPERS_PATH, 'Papers')}</nav>`
      : '',
    title: esc(page.title),
    description: esc(page.description),
    head,
    toc: r.shared.toc,
    segs: r.shared.segs,
    views: page.view,
    'icon:menu': r.shared.icons.menu,
    'icon:sun': r.shared.icons.sun,
    'icon:moon': r.shared.icons.moon,
  };
  return (
    shell
      .replace(/<!--\s*course:([a-z:]+)\s*-->/g, (all, name: string) => slots[name] ?? all)
      // the built shell points at its files from the top of the site ("./assets/..."); a page deeper down climbs first
      .replace(/(\s(?:src|href)=")\.\//g, `$1${ROOT}`)
      .replaceAll(ROOT, root)
  );
}

/**
 * What the browser code needs to know about the course, on every page. Kept small, and it must stay small:
 * papers are not in it, so the script every reader downloads does not grow when a paper is added.
 */
export interface Manifest {
  lessons: string[];
}

export function manifestOf(course: Course): Manifest {
  return {
    lessons: course.lessons.map(({ id }) => id),
  };
}
