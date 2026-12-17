import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { loadCourse } from '../../src/content/load';
import { esc, renderCourse } from '../../src/content/render';
import { toSteps } from '../../src/content/steps';

const course = loadCourse(process.cwd()).course!;
const rendered = renderCourse(course);
const text = z.string().trim().min(1);
const amount = z.number().finite();
const step = z.union([
  z.tuple([text, text, text, amount]),
  z.tuple([text, text, text, z.null(), z.object({ label: text, value: amount, unit: text })]),
]);
const example = z.object({ label: text, steps: z.array(step).min(3) });
const topic = z.object({
  title: text,
  ask: text,
  key: text,
  rule: text,
  unit: text,
  related: z.array(text).optional(),
  cases: z.tuple([example, example]),
});

for (const lesson of course.lessons) {
  it(`${lesson.id} has a pair of worked examples for every displayed calculation`, () => {
    const data = z.array(topic).parse(JSON.parse(readFileSync(join(lesson.dir, 'maths.json'), 'utf8')));
    const formulas = toSteps(lesson, course).flatMap((s) => s.text.filter((b) => b.type === 'formula'));
    expect(data).toHaveLength(Math.max(1, formulas.length));
    expect(new Set(data.map((t) => t.title)).size).toBe(data.length);
    const view = rendered.pages.find((p) => p.path === `lessons/${lesson.id}/`)!.view;
    const targets = [...view.matchAll(/(?:class="where-t"|class="mi-summary")[^\n]*?data-maths="([^"]+)"/g)].map((m) => m[1]);
    expect(targets).toEqual(['intro', ...formulas.map((_, i) => String(i))]);
    expect(view).toContain('data-maths="intro" aria-haspopup="dialog" aria-label="Maths"');
    const relatedTargets = [...view.matchAll(/<p data-b="[^"]+">[^\n]*?data-maths="([^"]+)"/g)].map((m) => m[1]);
    const prose = toSteps(lesson, course).flatMap((s) => s.text.filter((b) => b.type === 'text'));
    const mapped = prose.flatMap(({ md }) => {
      const matches = data.flatMap(({ related }, i) => (related?.some((prefix) => md.startsWith(prefix)) ? [String(i)] : []));
      expect(matches.length).toBeLessThanOrEqual(1);
      return matches;
    });
    for (const { related } of data) {
      for (const prefix of related ?? [])
        expect(
          prose.filter(({ md }) => md.startsWith(prefix)),
          prefix,
        ).toHaveLength(1);
    }
    expect(relatedTargets).toEqual(mapped);
    for (const index of new Set(mapped)) {
      const title = esc(data[Number(index)].title);
      expect(view).toContain(`data-maths="${index}" aria-haspopup="dialog" aria-label="${title}">${title} ↗</button>`);
    }
    for (const {
      title,
      cases: [a, b],
    } of data) {
      expect(a.label, title).not.toBe(b.label);
      expect(a.steps.length, title).toBe(b.steps.length);
      expect(a.steps, title).not.toEqual(b.steps);
      for (const c of [a, b]) expect(c.steps.at(-1)![3], title).not.toBeNull();
    }
  });
}

it('lists the same papers in chronological order on the shelf and in Contents', () => {
  const expected = [...course.papers].sort((a, b) => a.paper.year - b.paper.year || a.title.localeCompare(b.title)).map((p) => p.id);
  const shelf = rendered.pages.find((p) => p.path === 'papers/')!.view;
  const years = course.papers.map((p) => p.paper.year);
  for (let i = 0; i < years.length; i += 2) {
    const [start, end = start] = years.slice(i, i + 2);
    expect(shelf).toContain(`aria-label="Papers from ${start}${end === start ? '' : '–' + end}"`);
  }
  for (const html of [shelf, rendered.shared.toc]) {
    expect([...html.matchAll(/data-id="papers\/([^"]+)"/g)].map((m) => m[1])).toEqual(expected);
  }
});
