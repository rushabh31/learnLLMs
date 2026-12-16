import { describe, expect, it } from 'vitest';
import { loadCourse, visualNames } from '../../src/content/load';
import { renderCourse } from '../../src/content/render';
import { lessonSchema } from '../../src/content/schema';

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
    const out = renderCourse(course!);
    for (const l of course!.lessons) expect(out.views).toContain(`id="${l.id}"`);
    expect(out.views).not.toMatch(/\{\{\w+\}\}/);
    const asked = [...out.views.matchAll(/data-fig="([^"]+)"/g)].map((m) => m[1]);
    expect(asked.length).toBeGreaterThan(40);
    for (const name of asked) expect(course!.visuals[name], name).toBeTruthy();
  });

  it('opens outside links in a new tab', () => {
    const out = renderCourse(course!);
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

describe('visualNames', () => {
  it('finds the names declared in a visuals.ts file', () => {
    const src =
      "export default defineVisuals({\n  'one-two': (host) => {\n    const x = { inner: 1 };\n  },\n  three: (host, ctx) => {},\n});\n";
    expect(visualNames(src)).toEqual(['one-two', 'three']);
  });
});
