/**
 * Turns the Course object into HTML. Runs at build time, so the finished pages are in index.html
 * before any script loads. The browser code (src/app) only adds behaviour: routing, progress,
 * the check questions and the visuals.
 */
import { Marked } from 'marked';
import type { Course, Lesson } from './load';
import type { Block, Question } from './schema';

const marked = new Marked({ gfm: true, breaks: false });

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON = {
  menu: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h7" /></svg>',
  close: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>',
  back: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3.5L5 8l4.5 4.5" /></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3.5L11 8l-4.5 4.5" /></svg>',
  sun: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1.75M8 12.75v1.75M1.5 8h1.75M12.75 8h1.75M3.4 3.4l1.25 1.25M11.35 11.35l1.25 1.25M12.6 3.4l-1.25 1.25M4.65 11.35L3.4 12.6" /></svg>',
  moon: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.25 9.6A5.75 5.75 0 0 1 6.4 2.75a5.75 5.75 0 1 0 6.85 6.85z" /></svg>',
} as const;

export interface Rendered {
  title: string;
  description: string;
  /** the lesson list (rail on wide screens, sheet on small ones) */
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
  const paragraphs = (md: string): string =>
    md
      .trim()
      .split(/\n\s*\n/)
      .map((p) => `<p>${inline(p)}</p>`)
      .join('\n');
  const two = (n: number): string => String(n).padStart(2, '0');
  const lower = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

  /* ---------- blocks ---------- */

  const question = (q: Question, lessonId: string): string => `
<div class="check" data-check="${lessonId}" data-answer="${q.answer - 1}">
  <p class="ck">Check yourself</p>
  <p class="cq">${inline(q.question)}</p>
  <div class="co">${q.options.map((o) => `<button type="button">${inline(o)}</button>`).join('')}</div>
  <p class="cw" aria-live="polite" data-why="${esc(inline(q.why))}"></p>
</div>`;

  const recap = (upTo: Lesson): string => `
<div class="recap">${lessons
    .filter((l) => l.n < upTo.n)
    .map(
      (l) =>
        `<a href="#${l.id}"><span class="n">${two(l.n)}</span><span><b>${inline(l.recap?.title ?? l.title)}</b><span>${inline(l.recap?.text ?? l.takeaway ?? l.subtitle)}</span></span></a>`,
    )
    .join('\n')}</div>`;

  const block = (b: Block, lesson: Lesson): string => {
    switch (b.type) {
      case 'text':
        return paragraphs(b.md);
      case 'heading':
        return `<h2>${inline(b.md)}</h2>`;
      case 'visual':
        return `<div data-fig="${b.name}"${b.wide ? ' data-wide' : ''}${b.props ? ` data-props="${esc(JSON.stringify(b.props))}"` : ''}></div>`;
      case 'formula':
        return `<div class="formula">${b.md
          .trim()
          .split('\n')
          .map((line) => inline(line))
          .join('<br>')}</div>`;
      case 'list':
        return `<ul>${b.items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`;
      case 'recap':
        return recap(lesson);
      case 'quiz': {
        const data = {
          completes: b.quiz.completes ?? lesson.id,
          goodFrom: b.quiz.good_from,
          results: Object.fromEntries(Object.entries(b.quiz.results).map(([k, v]) => [k, inline(v)])),
          questions: b.quiz.questions.map((q) => ({
            q: inline(q.question),
            o: q.options.map(inline),
            a: q.answer - 1,
            why: inline(q.why),
          })),
        };
        return `<div class="check quiz" data-quiz="${esc(JSON.stringify(data))}"></div>`;
      }
      case 'html':
        return b.html;
    }
  };
  const blocks = (bs: readonly Block[], lesson: Lesson): string => bs.map((b) => block(b, lesson)).join('\n');

  /* ---------- a lesson ---------- */

  const lessonView = (l: Lesson, i: number): string => {
    const part = meta.parts[l.part];
    const prev = lessons[i - 1];
    const next = lessons[i + 1];
    const steps = part.pipeline
      .map((step, k) => {
        const cls = l.focus ? (k >= l.focus[0] && k <= l.focus[1] ? 'on' : k < l.focus[0] ? 'was' : '') : '';
        return `<li${cls ? ` class="${cls}"` : ''}${cls === 'on' ? ' aria-current="step"' : ''}><span>${esc(step)}</span></li>`;
      })
      .join('');
    return `
<section class="view lesson" id="${l.id}">
  <header class="l-head">
    <h1>${inline(l.heading)}</h1>
    <p class="lead">${inline(l.lead)}</p>
    <div class="where">
      <p class="where-t">Lesson ${l.n} <span>Part ${l.part + 1}, ${esc(lower(part.title))}</span></p>
      <ol class="map" aria-label="Where this lesson sits in the pipeline">${steps}</ol>
    </div>
  </header>
  <div class="prose">
${blocks(l.body, l)}
${l.takeaway ? `<div class="take"><b>In one line</b><p>${inline(l.takeaway)}</p></div>` : ''}
${l.more
  .map(
    (
      m,
    ) => `<details class="more"><summary><span class="sm-t">${inline(m.title)}</span>${m.hint ? `<small>${inline(m.hint)}</small>` : ''}</summary><div class="in">
${blocks(m.body, l)}
</div></details>`,
  )
  .join('\n')}
${l.check ? question(l.check, l.id) : ''}
  </div>
  <nav class="l-foot" aria-label="Lesson navigation">
    ${
      prev
        ? `<a class="pv" href="#${prev.id}"><small>Back</small><b>${esc(prev.title)}</b></a>`
        : `<a class="pv" href="#home"><small>Back</small><b>Start page</b></a>`
    }
    ${
      next
        ? `<a class="nx" href="#${next.id}"><small>Next, lesson ${next.n}</small><b>${esc(next.title)}: ${esc(lower(next.subtitle))}</b></a>`
        : `<a class="nx" href="#home"><small>Finished</small><b>Back to the start page</b></a>`
    }
  </nav>
</section>`;
  };

  /* ---------- lesson lists ---------- */

  const row = (l: Lesson): string =>
    `<a href="#${l.id}" data-id="${l.id}"><span class="n">${two(l.n)}</span><span class="t">${esc(l.title)}<small>${esc(l.subtitle)}</small></span><span class="d"></span></a>`;

  const toc = `
<div class="toc-top"><b>Lessons</b><button class="toc-close" type="button" aria-label="Close the lesson list">${ICON.close}</button></div>
<a class="toc-home" href="#home" data-id="home"><span class="n">${ICON.back}</span><span class="t">Start page</span><span></span></a>
${meta.parts
  .map(
    (p, pi) => `<p class="toc-part">Part ${pi + 1} <span>${esc(p.title)}</span></p>
${lessons
  .filter((l) => l.part === pi)
  .map(row)
  .join('\n')}`,
  )
  .join('\n')}`;

  /* ---------- the start page ---------- */

  const homeView = `
<section class="view home on" id="home">
  <div class="hero">
    <h1>${inline(home.heading)}</h1>
    <div class="hero-grid">
      <div class="hero-copy">
        <p class="hero-lede">${inline(home.lead)}</p>
        <div class="cta-row"><a class="btn go big-btn" id="cta" href="#${lessons[0]?.id ?? 'home'}" data-start="${esc(home.start_label)}">${esc(home.start_label)}</a></div>
        ${home.facts.length ? `<ul class="facts">${home.facts.map((f) => `<li><b>${inline(f.value)}</b> ${inline(f.label)}</li>`).join('')}</ul>` : ''}
      </div>
      <div class="demo">
        <div class="demo-h"><span class="live">${inline(home.demo.label)}</span></div>
        <div data-fig="${home.demo.visual}"></div>
      </div>
    </div>
  </div>
  <div class="journey">
    <h2>${inline(home.journey.heading)}</h2>
    <p>${inline(home.journey.text)}</p>
    <div class="parts">
${meta.parts
  .map(
    (p, pi) =>
      `<section class="part"><h3><span class="pn">Part ${pi + 1}</span>${esc(p.title)}</h3><ol>${lessons
        .filter((l) => l.part === pi)
        .map((l) => `<li>${row(l)}</li>`)
        .join('')}</ol></section>`,
  )
  .join('\n')}
    </div>
  </div>
  <p class="colophon">${inline(home.colophon)}</p>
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
