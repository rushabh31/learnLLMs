/**
 * Turns the Course object into HTML. Runs at build time, so the finished pages are in index.html
 * before any script loads. The browser code (src/app) only adds behaviour: routing, steps, progress,
 * the check questions and the visuals.
 */
import { Marked } from 'marked';
import type { Course, Lesson } from './load';
import type { Block, Question } from './schema';
import { toSteps, type Solo, type Step } from './steps';

const marked = new Marked({ gfm: true, breaks: false });

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON = {
  menu: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h7" /></svg>',
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>',
  back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3.5L5 8l4.5 4.5" /></svg>',
  sun: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1.75M8 12.75v1.75M1.5 8h1.75M12.75 8h1.75M3.4 3.4l1.25 1.25M11.35 11.35l1.25 1.25M12.6 3.4l-1.25 1.25M4.65 11.35L3.4 12.6" /></svg>',
  moon: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.25 9.6A5.75 5.75 0 0 1 6.4 2.75a5.75 5.75 0 1 0 6.85 6.85z" /></svg>',
} as const;

export interface Rendered {
  title: string;
  description: string;
  /** the lesson list */
  toc: string;
  /** one tick per lesson in the top bar */
  segs: string;
  /** start page and every lesson */
  views: string;
  icons: typeof ICON;
}

export function renderCourse(course: Course): Rendered {
  const { meta, home, lessons, vars } = course;

  /** Inline markdown -> HTML, with {{vars}} filled in and ==highlight== turned into <mark>. */
  const inline = (md: string): string => {
    const filled = md.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (all, name: string) => vars[name] ?? all);
    const html = marked.parseInline(filled.trim().replace(/\s*\n\s*/g, ' ')) as string;
    return html
      .replace(/==(.+?)==/g, '<mark>$1</mark>')
      .replace(/<a href="(https?:[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener"');
  };
  const paragraphs = (md: string, attr = ''): string =>
    md
      .trim()
      .split(/\n\s*\n/)
      .map((p) => `<p ${attr}>${inline(p)}</p>`)
      .join('\n');
  const two = (n: number): string => String(n).padStart(2, '0');
  const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

  /* ---------- blocks ---------- */

  const question = (q: Question, lessonId: string, b: string): string => `
<div class="check" data-check="${lessonId}" data-answer="${q.answer - 1}" ${b}>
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
        `<a href="#${l.id}"><span class="n">${two(l.n)}</span><span><b>${inline(l.recap?.title ?? l.title)}</b><span>${inline(l.recap?.text ?? l.takeaway ?? l.subtitle)}</span></span></a>`,
    )
    .join('\n')}</div>`;

  /** One block as HTML. `b` is its data-b attribute, which the browser tests use to prove no block is lost. */
  const block = (x: Block | Solo, lesson: Lesson, b: string): string => {
    switch (x.type) {
      case 'text':
        return paragraphs(x.md, b);
      case 'heading':
        return `<h2 ${b}>${inline(x.md)}</h2>`;
      case 'visual':
        return `<div data-fig="${x.name}"${x.props ? ` data-props="${esc(JSON.stringify(x.props))}"` : ''} ${b}></div>`;
      case 'formula':
        return `<div class="formula" ${b}>${x.md
          .trim()
          .split('\n')
          .map((line) => inline(line))
          .join('<br>')}</div>`;
      case 'list':
        return `<ul ${b}>${x.items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`;
      case 'recap':
        return 'part' in x ? recap(lesson, x.part, b) : '';
      case 'quiz': {
        const data = {
          completes: x.quiz.completes ?? lesson.id,
          goodFrom: x.quiz.good_from,
          results: Object.fromEntries(Object.entries(x.quiz.results).map(([k, v]) => [k, inline(v)])),
          questions: x.quiz.questions.map((q) => ({
            q: inline(q.question),
            o: q.options.map(inline),
            a: q.answer - 1,
            why: inline(q.why),
          })),
        };
        return `<div class="check quiz" data-quiz="${esc(JSON.stringify(data))}" ${b}></div>`;
      }
      case 'html':
        return `<div ${b}>${x.html}</div>`;
    }
  };

  /* ---------- a lesson, as a row of steps ---------- */

  const lessonView = (l: Lesson, i: number): string => {
    const part = meta.parts[l.part];
    const prev = lessons[i - 1];
    const next = lessons[i + 1];
    let n = 0;
    const b = (): string => `data-b="${l.id}-${++n}"`;
    const pipeline = part.pipeline
      .map((name, k) => {
        const cls = l.focus ? (k >= l.focus[0] && k <= l.focus[1] ? 'on' : k < l.focus[0] ? 'was' : '') : '';
        return `<li${cls ? ` class="${cls}"` : ''}${cls === 'on' ? ' aria-current="step"' : ''}><span>${esc(name)}</span></li>`;
      })
      .join('');
    const steps = toSteps(l, course);
    const deeper = l.more
      .map((m) => {
        const at = steps.findIndex((s) => s.label === m.title);
        return at < 0 ? '' : `<a href="#${l.id}/${at + 1}">${inline(m.title)}${m.hint ? `<small>${inline(m.hint)}</small>` : ''}</a>`;
      })
      .join('');
    const inside = (s: Step): string => {
      switch (s.kind) {
        case 'intro':
          return `
      <h1>${inline(l.heading)}</h1>
      <p class="lead" ${b()}>${inline(l.lead)}</p>
      <div class="where">
        <p class="where-t">Lesson ${l.n} <span>Part ${l.part + 1}, ${esc(lower(part.title))}</span></p>
        <ol class="map" aria-label="Where this lesson sits in the pipeline">${pipeline}</ol>
      </div>`;
        case 'take':
          return `
      ${l.takeaway ? `<div class="take" ${b()}><b>In one line</b><p>${inline(l.takeaway)}</p></div>` : ''}
      ${deeper ? `<p class="deeper"><span>Go deeper, if you like:</span>${deeper}</p>` : ''}`;
        case 'check':
          return l.check ? question(l.check, l.id, b()) : '';
        default:
          return [
            s.label ? `<p class="opt">Optional · ${inline(s.label)}</p>` : '',
            ...s.text.map((x) => block(x, l, b())),
            s.solo ? block(s.solo, l, b()) : '',
          ].join('\n');
      }
    };
    const html = steps
      .map((s, k) => {
        const text = inside(s);
        return `
    <section class="step" tabindex="-1" data-step="${k + 1}" data-kind="${s.kind}"${s.optional ? ' data-optional' : ''}${s.deep ? ' data-deep' : ''}${s.fig?.wide ? ' data-wide' : ''}>
      ${text.trim() ? `<div class="step-text">${text}</div>` : ''}
      ${s.fig ? `<div class="step-fig">${block(s.fig, l, b())}</div>` : ''}
    </section>`;
      })
      .join('');
    const main = steps.filter((s) => !s.optional).length;
    return `
<section class="view lesson" id="${l.id}" data-steps="${steps.length}">
  <div class="stage">${html}
  </div>
  <nav class="pager" aria-label="Lesson steps">
    <a class="pg-back btn ghost" href="#${prev?.id ?? 'home'}" aria-label="Back">${ICON.back}<span>Back</span></a>
    <span class="pg-pos" aria-hidden="true">${'<i></i>'.repeat(main)}</span>
    <span class="pg-n" aria-live="polite">Step 1 of ${main}</span>
    <a class="pg-next btn go" href="#${steps.length > 1 ? `${l.id}/2` : (next?.id ?? 'home')}">Continue</a>
  </nav>
</section>`;
  };

  /* ---------- the lesson list ---------- */

  const row = (l: Lesson): string =>
    `<a href="#${l.id}" data-id="${l.id}"><span class="n">${two(l.n)}</span><span class="t">${esc(l.title)}</span><span class="d"></span></a>`;

  const toc = `
<div class="toc-top"><b>${inline(home.journey.heading)}</b><a class="toc-home" href="#home">Start page</a><button class="toc-close" type="button" aria-label="Close the lesson list">${ICON.close}</button></div>
${meta.parts
  .map(
    (p, pi) =>
      `<section class="toc-part"><h3><span>Part ${pi + 1}</span> ${esc(p.title)}</h3><div class="toc-rows">${lessons
        .filter((l) => l.part === pi)
        .map(row)
        .join('')}</div></section>`,
  )
  .join('\n')}`;

  /* ---------- the start page: one screen ---------- */

  const homeView = `
<section class="view home on" id="home">
  <div class="stage"><div class="step on" tabindex="-1" data-kind="home">
    <div class="step-text hero-copy">
      <h1>${inline(home.heading)}</h1>
      <p class="hero-lede" data-b="home-1">${inline(home.lead)}</p>
      <div class="cta-row">
        <a class="btn go big-btn" id="cta" href="#${lessons[0]?.id ?? 'home'}" data-start="${esc(home.start_label)}">${esc(home.start_label)}</a>
        <button class="lk" type="button" data-open-toc>All ${lessons.length} lessons</button>
        <button class="lk" type="button" popovertarget="about">About</button>
      </div>
    </div>
    <div class="step-fig">
      <div class="demo">
        <div class="demo-h"><span class="live">${inline(home.demo.label)}</span></div>
        <div data-fig="${home.demo.visual}"></div>
      </div>
    </div>
  </div></div>
  <div id="about" popover class="about">
    <h2>About this course</h2>
    ${home.about ? paragraphs(home.about) : ''}
    ${home.facts.length ? `<ul class="facts">${home.facts.map((f) => `<li><b>${inline(f.value)}</b> ${inline(f.label)}</li>`).join('')}</ul>` : ''}
    <p>${inline(home.journey.text)}</p>
    <p class="colophon">${inline(home.colophon)}</p>
    <button class="btn" type="button" popovertarget="about" popovertargetaction="hide">Close</button>
  </div>
  <noscript>
    <ol class="noscript-list">${lessons.map((l) => `<li><a href="#${l.id}">${l.n}. ${esc(l.title)}</a></li>`).join('')}</ol>
  </noscript>
</section>`;

  return {
    title: meta.title,
    description: meta.description,
    toc,
    segs: lessons.map(() => '<i></i>').join(''),
    views: homeView + lessons.map(lessonView).join('\n'),
    icons: ICON,
  };
}

/** What the browser code needs to know about the course. Kept small: the text is already in the HTML. */
export interface Manifest {
  title: string;
  lessons: { id: string; n: number; title: string; subtitle: string; part: number }[];
  /** visual name -> folder that defines it */
  visuals: Record<string, string>;
}

export function manifestOf(course: Course): Manifest {
  return {
    title: course.meta.title,
    lessons: course.lessons.map(({ id, n, title, subtitle, part }) => ({ id, n, title, subtitle, part })),
    visuals: course.visuals,
  };
}
