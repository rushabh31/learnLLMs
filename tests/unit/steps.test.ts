import { describe, expect, it } from 'vitest';
import { loadCourse, MAX_PAPER_STEPS, MAX_STEPS, type Lesson } from '../../src/content/load';
import { fillPage, renderCourse } from '../../src/content/render';
import { SECTIONS, SECTION_TITLES, type Block } from '../../src/content/schema';
import { toPaperSteps, toSteps, type Step } from '../../src/content/steps';

const text = (n: number): Block => ({ type: 'text', md: 'x'.repeat(n) });
const heading: Block = { type: 'heading', md: 'H' };
const visual = (name: string): Block => ({ type: 'visual', name, wide: false, props: null });

const lesson = (body: Block[], more: Lesson['more'] = []): Lesson => ({
  id: 'x',
  n: 3,
  part: 1,
  focus: null,
  needs: [],
  dir: '',
  title: 'T',
  subtitle: 'S',
  heading: 'H',
  lead: 'L',
  takeaway: 'Short.',
  check: { question: 'Q?', options: ['a', 'b'], answer: 1, why: 'w' },
  body,
  more,
});
const at = (n: number, part: number): Lesson => ({ ...lesson([]), id: 'l' + n, n, part });
const course = {
  meta: {
    title: '',
    description: '',
    parts: [
      { title: 'One', pipeline: ['a', 'b'], lessons: [] },
      { title: 'Two', pipeline: ['a', 'b'], lessons: [] },
      { title: 'Three', pipeline: ['a', 'b'], lessons: [] },
    ],
  },
  lessons: [at(1, 0), at(2, 1), at(3, 1), at(4, 2)],
};
const body = (blocks: Block[]): Step[] => toSteps(lesson(blocks), course).filter((s) => s.kind === 'body');
const shape = (steps: Step[]): string[] => steps.map((s) => [...s.text.map((b) => b.type), ...(s.fig ? [s.fig.name] : [])].join(' '));

describe('toSteps', () => {
  it('starts a new step at a heading', () => {
    expect(shape(body([text(10), heading, text(10)]))).toEqual(['text', 'heading text']);
  });

  it('ends a step at a visual, and gives a visual after a visual its own step', () => {
    expect(shape(body([text(10), visual('a'), visual('b'), text(10)]))).toEqual(['text a', 'b', 'text']);
  });

  it('splits text over the 620 character budget, but never leaves a heading alone', () => {
    expect(shape(body([text(310), text(310), text(1)]))).toEqual(['text text', 'text']);
    expect(shape(body([heading, text(800), text(10)]))).toEqual(['heading text', 'text']);
  });

  it('counts list items and formula lines', () => {
    const list: Block = { type: 'list', items: Array.from({ length: 10 }, () => 'x'.repeat(10)) };
    expect(shape(body([text(200), list]))).toEqual(['text', 'list']);
    const formula: Block = { type: 'formula', md: 'a\nb\nc' };
    expect(shape(body([formula, text(200)]))).toEqual(['formula', 'text']);
  });

  it('never lets a formula open a step alone: the sentence before it comes along', () => {
    const formula: Block = { type: 'formula', md: 'a\nb\nc' };
    expect(shape(body([text(200), formula]))).toEqual(['text formula']);
    expect(shape(body([text(300), text(200), formula]))).toEqual(['text', 'text formula']);
  });

  it('makes one step per earlier course part for a recap', () => {
    const steps = body([{ type: 'recap' }]);
    expect(steps.map((s) => s.solo)).toEqual([
      { type: 'recap', part: 0 },
      { type: 'recap', part: 1 },
    ]);
    expect(steps[0].text).toEqual([{ type: 'heading', md: 'Part 1: One' }]);
  });

  it('gives a quiz a step of its own, after its heading and text', () => {
    const quiz: Block = { type: 'quiz', quiz: { questions: [], results: { perfect: '', good: '', start: '' }, good_from: 1 } };
    const steps = body([heading, text(10), quiz, text(10)]);
    expect(shape(steps)).toEqual(['heading text', '', 'text']);
    expect(steps[1].solo).toBe(quiz);
  });

  it('orders intro, body, take, optional steps, check', () => {
    const more = [
      { title: 'Maths', body: [text(10), heading, text(10)] },
      { title: 'Real', body: [text(10)] },
    ];
    const steps = toSteps(lesson([text(10)], more), course);
    expect(steps.map((s) => s.kind)).toEqual(['intro', 'body', 'take', 'more', 'more', 'more', 'check']);
    expect(steps.map((s) => s.optional)).toEqual([false, false, false, true, true, true, false]);
    expect(steps.slice(3, 6).map((s) => s.label)).toEqual(['Maths', 'Maths', 'Real']);
  });

  it('marks the steps of an advanced section', () => {
    const more = [
      { title: 'Gently', body: [text(10)] },
      { title: 'In full', advanced: true, body: [text(10), heading, text(10)] },
      { title: 'Real', body: [text(10)] },
    ];
    const steps = toSteps(lesson([text(10)], more), course);
    expect(steps.filter((s) => s.kind === 'more').map((s) => !!s.deep)).toEqual([false, true, true, false]);
  });

  it('gives every step its depth: the lesson 1, a more section 2, the advanced one 3', () => {
    const more = [
      { title: 'Gently', body: [text(10)] },
      { title: 'In full', advanced: true, body: [text(10), heading, text(10)] },
      { title: 'Real', body: [text(10)] },
    ];
    expect(toSteps(lesson([text(10)], more), course).map((s) => s.level)).toEqual([1, 1, 1, 2, 3, 3, 2, 1]);
  });

  it('leaves out the take and check steps a lesson does not have', () => {
    const bare = { ...lesson([text(10)]), takeaway: undefined, check: undefined };
    expect(toSteps(bare, course).map((s) => s.kind)).toEqual(['intro', 'body']);
  });
});

describe('the rendered steps', () => {
  const real = loadCourse(process.cwd()).course!;
  const rendered = renderCourse(real);
  const html = rendered.pages.map((p) => p.view).join('');
  const viewOf = (path: string): string => rendered.pages.find((p) => p.path === path)!.view;

  it('marks the tab of the section on every page, and only that one', () => {
    for (const page of rendered.pages) {
      const out = fillPage('<!-- course:section -->|<!-- course:tabs -->', rendered, page);
      const section = page.path.startsWith('papers/') ? 'papers' : 'course';
      expect(out.split('|')[0], page.path).toBe(section);
      const marked = [...out.matchAll(/aria-current="(\w+)">(\w+)</g)].map((m) => `${m[2]} ${m[1]}`);
      const label = section === 'papers' ? 'Papers' : 'Course';
      expect(marked, page.path).toEqual([`${label} ${page.path === '' || page.path === 'papers/' ? 'page' : 'true'}`]);
    }
  });

  it('links each part on the first screen of a paper to the first step of that part', () => {
    for (const p of real.papers) {
      const steps = toPaperSteps(p);
      const map = /<ol class="map"[^>]*>(.*?)<\/ol>/.exec(viewOf(`papers/${p.id}/`))![1];
      const links = [...map.matchAll(/href="#(\d+)"/g)].map((m) => Number(m[1]));
      const maths = steps.findIndex((step) => step.optional && step.label === 'The maths, gently');
      expect(links.slice(SECTIONS.length), p.id).toEqual(maths < 0 ? [] : [maths + 1]);
      if (maths >= 0) expect(map).toContain(`href="#${maths + 1}">Maths</a>`);
      SECTIONS.forEach((k, i) => {
        const at = links[i] - 1;
        expect(steps[at].label, k).toBe(SECTION_TITLES[k]);
        expect(
          steps
            .slice(0, at)
            .filter((x) => !x.optional)
            .at(-1)!.label,
          k,
        ).not.toBe(SECTION_TITLES[k]);
      });
    }
  });

  it('groups the pager marks of a paper by part, and leaves a lesson’s alone', () => {
    // six parts, the summary and the question each start a group
    for (const p of real.papers) expect(viewOf(`papers/${p.id}/`).match(/<i data-part><\/i>/g), p.id).toHaveLength(8);
    for (const l of real.lessons) expect(viewOf(`lessons/${l.id}/`)).not.toContain('data-part');
  });

  it('gives each planned paper the number of its lesson', () => {
    // Keep exercising planned entries even after every scheduled paper has shipped.
    const planned = [{ name: 'An upcoming paper', lesson: 'tokens', year: 2018, url: 'https://example.org/paper' }];
    const shelf = renderCourse({ ...real, papersPage: { ...real.papersPage!, planned } }).pages.find((page) => page.path === 'papers/')!;
    const rows = [...shelf.view.matchAll(/<span class="t">([^<]+)<\/span><span class="pill quiet"[^>]*>([^<]+)</g)];
    expect(rows.map((m) => [m[1], m[2]])).toEqual(planned.map((x) => [x.name, `Lesson ${real.lessons.find((l) => l.id === x.lesson)!.n}`]));
    expect(rows.length).toBeGreaterThan(0);
  });

  it('writes every block of every lesson exactly once', () => {
    for (const l of real.lessons) {
      const steps = toSteps(l, real);
      const source = [...l.body, ...l.more.flatMap((m) => m.body)].filter((b) => b.type !== 'recap');
      // the generated "Part N" headings of a recap are blocks too
      const placed = steps.flatMap((s) => [...s.text, ...(s.fig ? [s.fig] : []), ...(s.solo?.type === 'quiz' ? [s.solo] : [])]);
      const recaps = steps.filter((s) => s.solo?.type === 'recap').length;
      expect(placed.length, l.id).toBe(source.length + recaps);
    }
  });

  it('gives the steps of a real lesson their depth', () => {
    const choose = real.lessons.find((l) => l.id === 'choose')!;
    const levelOf = new Map(toSteps(choose, real).map((s) => [s.kind === 'more' ? s.label : 'main', s.level]));
    expect(levelOf.get('main')).toBe(1);
    expect(levelOf.get('The maths, gently')).toBe(2);
    expect(levelOf.get('The maths, in full')).toBe(3);
    expect(levelOf.get('In real LLMs')).toBe(2);
    for (const s of toSteps(choose, real)) expect(s.level === 1).toBe(!s.optional);
  });

  it('writes the depth on every step, and its name above every deeper one', () => {
    const view = viewOf('lessons/choose/');
    expect(view.match(/data-level="[123]"/g)).toHaveLength(
      toSteps(
        real.lessons.find((l) => l.id === 'choose')!,
        real,
      ).length,
    );
    expect(view).toContain('Closer · The maths, gently');
    expect(view).toContain('In full · The maths, in full');
    expect(html).not.toContain('Optional ·');
  });

  it('keeps every page short enough for the pager to mark', () => {
    for (const l of real.lessons) expect(toSteps(l, real).length, l.id).toBeLessThanOrEqual(MAX_STEPS);
    for (const p of real.papers) expect(toPaperSteps(p).length, p.id).toBeLessThanOrEqual(MAX_PAPER_STEPS);
  });

  it('gives every step a number and every lesson a pager', () => {
    for (const l of real.lessons) {
      const n = toSteps(l, real).length;
      expect(html).toContain(`id="${l.id}" data-steps="${n}"`);
    }
    expect(html.match(/class="pager"/g)).toHaveLength(real.lessons.length + real.papers.length);
    expect(html).not.toContain('<details');
  });
});
