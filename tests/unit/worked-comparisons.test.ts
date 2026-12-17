import { expect, it } from 'vitest';
import { loadCourse } from '../../src/content/load';
import { renderCourse } from '../../src/content/render';
import { toSteps, toPaperSteps } from '../../src/content/steps';
import { endpoints } from '../../src/content/maths';

const course = loadCourse(process.cwd()).course!;
const rendered = renderCourse(course);

for (const item of [...course.lessons, ...course.papers]) {
  const paper = 'paper' in item;
  const steps = paper ? toPaperSteps(item) : toSteps(item, course);
  const view = rendered.pages.find((p) => p.path === (paper ? 'papers/' : 'lessons/') + item.id + '/')!.view;
  it(`${item.id} illustrates each formula with two comparable outcomes`, () => {
    const blocks = steps.flatMap((s) => s.text);
    const equations = blocks.filter((b) => b.type === 'formula');
    const topics = item.maths!;
    const expected = topics.filter((t) => !t.anchor);
    if (equations.length) expect(expected).toHaveLength(equations.length);
    for (const topic of topics) {
      const pair = endpoints(topic);
      expect(pair, topic.title).toBeDefined();
      const [a, b] = topic.cases.map((c) => c.steps);
      expect(a.length).toBe(b.length);
      expect(pair).toEqual([a.at(-1), b.at(-1)]);
      for (const [i, left] of a.entries()) {
        const right = b[i];
        const context = `${topic.title}, step ${i + 1}`;
        expect(left[3] === null, context).toBe(right[3] === null);
        for (const step of [left, right]) {
          expect(step, context).toHaveLength(step[3] === null ? 5 : 4);
          expect(Number.isFinite(step[3] ?? step[4]?.value), context).toBe(true);
        }
        if (left[3] === null) {
          const { label, unit } = left[4];
          expect(label, context).toMatch(/\S/);
          expect(unit, context).toMatch(/\S/);
          expect(right[4], context).toMatchObject({ label, unit });
        }
      }
      expect(topic.cases[0].label).not.toBe(topic.cases[1].label);
      if (topic.anchor) expect(blocks.filter((b) => b.type === 'text' && b.md.startsWith(topic.anchor!))).toHaveLength(1);
    }
    const inline = [...view.matchAll(/class="maths-inline"/g)];
    expect(inline.length).toBeGreaterThanOrEqual(paper ? Math.max(1, equations.length) : equations.length);
    expect([...view.matchAll(/data-maths-case-inline="/g)]).toHaveLength(2 * inline.length);
  });
  if (paper)
    it(`${item.id} links a teaching reference on the main path`, () => {
      const references = steps
        .filter((s) => !s.optional)
        .flatMap((s) => s.text)
        .filter((b) => b.type === 'text' && /\]\(https:\/\//.test(b.md));
      expect(references.length).toBeGreaterThan(0);
    });
}
