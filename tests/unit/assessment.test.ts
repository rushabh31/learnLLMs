import { describe, expect, it } from 'vitest';
import { loadCourse } from '../../src/content/load';
import { renderCourse } from '../../src/content/render';
import { lessonSchema } from '../../src/content/schema';

describe('assessment explanations', () => {
  const base = {
    title: 'Check',
    subtitle: 'Three choices',
    heading: 'Learn',
    lead: 'Practise the idea.',
    body: [{ text: 'Try it.' }],
  };
  const question = {
    question: 'Which is first?',
    options: ['A', 'B', 'C'],
    answer: 1,
    why: 'A comes first.',
  };

  it('validates clues in option order and allows legacy questions', () => {
    const valid = (hints?: string[]): boolean => lessonSchema.safeParse({ ...base, check: { ...question, hints } }).success;
    expect(valid()).toBe(true);
    expect(valid(['', 'Look earlier.', 'Start at the beginning.'])).toBe(true);
    expect(valid(['', 'Look earlier.'])).toBe(false);
    expect(valid(['Clue goes on a wrong answer.', 'Look earlier.', 'Start at the beginning.'])).toBe(false);
    expect(valid(['', ' ', 'Start at the beginning.'])).toBe(false);
  });

  it('renders the recap quiz clues and review destinations', () => {
    const { course } = loadCourse(process.cwd());
    const page = renderCourse(course!).pages.find((p) => p.path === 'lessons/recap/');
    expect(page?.view).toContain('data-quiz');
    expect(page?.view).toContain('The text is assembled one token at a time.');
    expect(page?.view).toContain('&quot;topics&quot;');
    expect(page?.view).toContain('%root%lessons/vectors/');
  });
});
