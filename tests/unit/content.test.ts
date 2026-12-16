import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { checkLesson, checkPaper, checkPapersPage, checkTracks, loadCourse, visualNames, type Lesson } from '../../src/content/load';
import { fillPage, plain, renderCourse } from '../../src/content/render';
import { lessonSchema, papersSchema, type CourseFile } from '../../src/content/schema';

const { course, issues } = loadCourse(process.cwd());

describe('the course content', () => {
  it('loads without errors', () => {
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(course).not.toBeNull();
  });

  it('numbers the lessons in the order of course.yaml', () => {
    const order = course!.meta.parts.flatMap((p) => p.lessons);
    expect(course!.lessons.map((l) => l.id)).toEqual(order);
    expect(course!.lessons.map((l) => l.n)).toEqual(order.map((_, i) => i + 1));
  });

  it('renders every lesson, with every visual it asks for', () => {
    const out = {
      views: renderCourse(course!)
        .pages.map((p) => p.view)
        .join(''),
    };
    for (const l of course!.lessons) expect(out.views).toContain(`id="${l.id}"`);
    expect(out.views).not.toMatch(/\{\{\w+\}\}/);
    const asked = [...out.views.matchAll(/data-fig="([^"]+)"/g)].map((m) => m[1]);
    expect(asked.length).toBeGreaterThan(40);
    for (const name of asked) expect(course!.visuals[name], name).toBeTruthy();
  });

  it('opens outside links in a new tab', () => {
    const out = {
      views: renderCourse(course!)
        .pages.map((p) => p.view)
        .join(''),
    };
    for (const a of out.views.match(/<a [^>]*href="https?:[^>]*>/g) ?? []) expect(a).toContain('rel="noopener"');
  });
});

describe('the rules for a lesson file', () => {
  const ok = { title: 'T', subtitle: 'S', heading: 'H', lead: 'L', body: [{ text: 'hello' }] };

  it('accepts a small lesson', () => {
    expect(lessonSchema.safeParse(ok).success).toBe(true);
  });

  it('rejects a misspelt field instead of ignoring it', () => {
    expect(lessonSchema.safeParse({ ...ok, takaway: 'x' }).success).toBe(false);
  });

  it('rejects an unknown kind of block', () => {
    expect(lessonSchema.safeParse({ ...ok, body: [{ video: 'x' }] }).success).toBe(false);
  });

  it('rejects an answer that points at no option', () => {
    const check = { question: 'Q?', options: ['a', 'b'], answer: 3, why: 'w' };
    expect(lessonSchema.safeParse({ ...ok, check }).success).toBe(false);
  });
});

describe('the shape of the course', () => {
  const part = (n: number, track?: string) => ({
    title: 'P',
    track,
    pipeline: ['a', 'b'],
    lessons: Array.from({ length: n }, (_, i) => `l${i}`),
  });
  const meta = (parts: ReturnType<typeof part>[]): CourseFile => ({
    title: '',
    description: '',
    tracks: ['One', 'Two'],
    parts,
  });
  const messages = (m: ReturnType<typeof meta>): string =>
    checkTracks(m)
      .map((p) => p.message)
      .join('\n');

  it('accepts two tracks, and a course with none', () => {
    expect(messages(meta([part(3), part(2, 'Two')]))).toBe('');
    expect(messages({ ...meta([part(3)]), tracks: undefined })).toBe('');
  });

  it('reports a track that is not declared', () => {
    expect(messages(meta([part(3), part(2, 'Three')]))).toContain('there is no track "Three"');
  });

  it('reports a track that is split', () => {
    expect(messages(meta([part(3), part(2, 'Two'), part(1)]))).toContain('must be next to each other');
  });

  it('reports more lessons or parts than the lesson list can show', () => {
    expect(messages(meta([part(17), part(2, 'Two')]))).toContain('has 17 lessons; 16 is');
    expect(messages(meta([...Array.from({ length: 6 }, () => part(1)), part(2, 'Two')]))).toContain('has 6 parts; 5 is');
  });

  const lesson = course!.lessons.find((l) => l.id === 'learn')!;
  const check = (over: Partial<Lesson>, earlier: string[] = ['guess']): string =>
    checkLesson({ ...lesson, ...over }, course!, new Set(earlier))
      .map((p) => p.message)
      .join('\n');
  const section = (title: string, advanced = false) => ({ title, advanced, body: [{ type: 'text' as const, md: 'x' }] });

  it('accepts a shipped lesson, and a needs entry that comes before it', () => {
    expect(check({ needs: ['guess'] })).toBe('');
  });

  it('reports a needs entry that does not come earlier', () => {
    expect(check({ needs: ['recap'] })).toContain('"recap" is not a lesson that comes before this one');
  });

  it('reports a fourth section and a second advanced one', () => {
    expect(check({ more: ['a', 'b', 'c', 'd'].map((t) => section(t)) })).toContain('4 sections; three is the most');
    expect(check({ more: [section('a', true), section('b', true)] })).toContain('only one section');
  });

  it('reports more screens than the pager can mark', () => {
    const body = Array.from({ length: 30 }, () => ({ type: 'heading' as const, md: 'H' }));
    expect(check({ body, more: [] })).toContain('24 is the most');
  });

  it('counts the lessons after the first track', () => {
    expect(course!.vars.more_lessons).toBe('14');
  });
});

describe('visualNames', () => {
  it('finds the names declared in a visuals.ts file', () => {
    const src =
      "export default defineVisuals({\n  'one-two': (host) => {\n    const x = { inner: 1 };\n  },\n  three: (host, ctx) => {},\n});\n";
    expect(visualNames(src)).toEqual(['one-two', 'three']);
  });
});

describe('the rules for a paper file', () => {
  const text = (t: string) => [{ text: t }];
  const ok = {
    title: 'T',
    subtitle: 'S',
    heading: 'H',
    lead: 'L',
    paper: { authors: ['A'], year: 2017, url: 'https://example.org/p', version: 'v1', checked: '2026-01-01' },
    sources: { abs: { where: 'Abstract', quote: 'Q' } },
    question: text('A claim [[abs]].'),
    obstacle: text('b'),
    idea: [{ text: 'c' }, { visual: 'p-fig' }],
    works: text('d'),
    found: text('e'),
    limits: text('f'),
    takeaway: 'Z',
    check: { question: 'Q?', options: ['a', 'b'], answer: 1, why: 'w' },
  };
  const problems = (raw: unknown) => checkPaper(raw, { 'p-fig': 'papers/p' }, new Set(['tokens'])).problems;
  const reports = (raw: unknown, message: RegExp) =>
    expect(problems(raw)).toEqual([{ level: 'error', message: expect.stringMatching(message) as unknown }]);

  it('accepts a small paper', () => {
    expect(problems(ok)).toEqual([]);
  });

  it('accepts a cited paraphrase or quotation and requires exactly one', () => {
    const summary = { where: 'Abstract', summary: 'In our own words.' };
    expect(problems({ ...ok, sources: { abs: summary } })).toEqual([]);
    for (const abs of [{ where: 'Abstract' }, { ...summary, quote: 'Copied.' }]) {
      reports({ ...ok, sources: { abs } }, /^sources\.abs: give exactly one of quote or summary$/);
    }
  });

  it('links an opener action to a main-path figure only', () => {
    expect(problems({ ...ok, watch: { label: 'Watch', visual: 'p-fig' } })).toEqual([]);
    reports({ ...ok, watch: { label: 'Watch', visual: 'missing' } }, /^watch\.visual:/);
  });

  it('reports a number with no source', () => {
    reports({ ...ok, found: text('It scored 28.4.') }, /^text: a number without a source/);
    expect(problems({ ...ok, found: text('It scored 28.4 [[abs]]. Ours has 2 heads [[ours]].') })).toEqual([]);
  });

  it('reports a [[name]] that is not in sources', () => {
    reports({ ...ok, found: text('It works [[table]].') }, /^text: \[\[table\]\] is not listed under sources/);
  });

  it('reports an empty part', () => {
    reports({ ...ok, limits: [] }, /^limits: this part is empty/);
  });

  it('reports a needs entry that is not a lesson', () => {
    reports({ ...ok, needs: ['tokens', 'nope'] }, /^needs: there is no lesson "nope"$/);
  });

  it('reports a place in the paper that could not be found again', () => {
    const sources = { abs: { where: 'somewhere near the end', quote: 'Q' } };
    reports({ ...ok, sources }, /^sources\.abs\.where: write the place as/);
  });

  it('reports nothing for the shipped paper', () => {
    const raw: unknown = parseYaml(readFileSync('content/papers/attention-is-all-you-need/paper.yaml', 'utf8'));
    expect(checkPaper(raw, course!.visuals, new Set(course!.lessons.map((l) => l.id))).problems).toEqual([]);
  });
});

describe('the rules for the list of papers', () => {
  const row = (lesson: string) => ({ name: 'A', year: 2020, url: 'https://example.org/a', lesson });
  const paper = (url: string) => ({ paper: { ...course!.papers[0].paper, url } });
  const problems = (planned: unknown[], urls: string[]) =>
    checkPapersPage(papersSchema.parse({ title: 'T', heading: 'H', lead: 'L', planned }), urls.map(paper), new Set(['tokens'])).map(
      (p) => p.message,
    );

  it('reports a planned entry with an unknown lesson', () => {
    expect(problems([row('nope')], [])).toEqual(['planned.0.lesson: there is no lesson "nope"']);
  });

  it('reports a planned entry for a paper that is written', () => {
    expect(problems([row('tokens')], ['https://example.org/a'])).toEqual(['planned.0: this paper is written: remove it from planned']);
  });

  it('accepts content for several shelf pages', () => {
    expect(problems(Array(7).fill(row('tokens')), ['https://example.org/p', 'https://example.org/q', 'https://example.org/r'])).toEqual([]);
  });

  it('reports nothing for the shipped list', () => {
    const data = papersSchema.parse(parseYaml(readFileSync('content/papers/papers.yaml', 'utf8')));
    expect(checkPapersPage(data, course!.papers, new Set(course!.lessons.map((l) => l.id)))).toEqual([]);
  });
});

describe('the head of a page', () => {
  const r = renderCourse(course!);
  const head = (siteUrl: string, hasCard: boolean) => fillPage('<!-- course:head -->', r, r.pages[0], siteUrl, hasCard);

  it('points to a share picture only when there is one, and a full address for it', () => {
    expect(head('https://example.org', true)).toContain('og:image" content="https://example.org/card.png"');
    expect(head('https://example.org', true)).toContain('summary_large_image');
    for (const html of [head('https://example.org', false), head('', true), head('', false)]) {
      expect(html).not.toContain('og:image');
      expect(html).toContain('content="summary"');
    }
  });

  it('describes a page in plain words, with the blank and without source chips', () => {
    expect(plain('“The cat sat on the ___” one word at a time [[venue]]. It&#39;s <strong>new</strong>.')).toBe(
      "“The cat sat on the ___” one word at a time. It's new.",
    );
  });
});
