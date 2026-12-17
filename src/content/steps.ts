/**
 * Cuts a lesson into screen-sized steps. A heading starts a new step, a visual ends one, and text is
 * split when it gets too long for one phone screen. Runs at build time (used by render.ts).
 */
import type { Course, Lesson, Paper } from './load';
import { SECTIONS, SECTION_TITLES, type Block } from './schema';

export type VisualBlock = Extract<Block, { type: 'visual' }>;
export type Solo = Extract<Block, { type: 'quiz' }> | { type: 'recap'; part: number };
export type StepKind = 'intro' | 'body' | 'take' | 'more' | 'check';

export interface Step {
  kind: StepKind;
  optional: boolean;
  /** which depth walks the step: 1 the lesson itself, 2 a `more:` section, 3 the `advanced: true` section */
  level: 1 | 2 | 3;
  /** title of the `more:` section an optional step belongs to, or of the part of a paper a step is in */
  label?: string;
  /** the section is marked `advanced: true`: Continue from the other optional steps walks past it */
  deep?: boolean;
  text: Block[];
  fig?: VisualBlock;
  /** a part's recap rows, or the quiz */
  solo?: Solo;
}

/** How much text fits one step, in characters of source text. */
const BUDGET = 620;

function cost(b: Block, formulaExtra: number): number {
  switch (b.type) {
    case 'text':
      return b.md.length;
    case 'list':
      return b.items.reduce((n, i) => n + i.length + 40, 0);
    case 'formula':
      return formulaExtra + 150 * b.md.trim().split('\n').length;
    case 'html':
      return 400;
    default:
      return 0;
  }
}

type Cut = Pick<Step, 'text' | 'fig' | 'solo'>;
type Outline = Pick<Course, 'meta' | 'lessons'>;

/** `lesson` and `course` are only needed for a recap block, which only a lesson can hold. */
function split(body: readonly Block[], lesson?: Lesson, course?: Outline): Cut[] {
  const out: Cut[] = [];
  const illustrated = !!lesson?.maths?.length;
  const size = (b: Block): number => cost(b, illustrated ? 185 : 0);
  let text: Block[] = [];
  let used = 0;
  const close = (fig?: VisualBlock): void => {
    if (text.length || fig) out.push(fig ? { text, fig } : { text });
    text = [];
    used = 0;
  };
  for (const b of body) {
    switch (b.type) {
      case 'heading':
        close();
        text.push(b);
        break;
      case 'visual':
        close(b);
        break;
      case 'recap':
        close();
        if (!lesson || !course) break;
        course.meta.parts.forEach((p, part) => {
          if (course.lessons.some((l) => l.part === part && l.n < lesson.n))
            out.push({ text: [{ type: 'heading', md: `Part ${part + 1}: ${p.title}` }], solo: { type: 'recap', part } });
        });
        break;
      case 'quiz':
        close();
        out.push({ text: [], solo: b });
        break;
      default:
        if (used && used + size(b) > BUDGET) {
          // Keep nearby context with the equation when there is room for the illustration.
          const last = text.at(-1);
          const lead =
            b.type === 'formula' &&
            last?.type === 'text' &&
            text.at(-2)?.type !== 'heading' &&
            (!illustrated || size(last) + size(b) <= BUDGET)
              ? text.pop()
              : undefined;
          close();
          if (lead) {
            text.push(lead);
            used = size(lead);
          }
        }
        text.push(b);
        used += size(b);
    }
  }
  close();
  return out;
}

export function toSteps(lesson: Lesson, course: Outline): Step[] {
  const steps: Step[] = [{ kind: 'intro', optional: false, level: 1, text: [] }];
  for (const c of split(lesson.body, lesson, course)) steps.push({ kind: 'body', optional: false, level: 1, ...c });
  // the take step also holds the links into the optional steps, so it exists whenever they do
  if (lesson.takeaway || lesson.more.length) steps.push({ kind: 'take', optional: false, level: 1, text: [] });
  for (const m of lesson.more) for (const c of split(m.body, lesson, course)) steps.push(deeper(m, c));
  if (lesson.check) steps.push({ kind: 'check', optional: false, level: 1, text: [] });
  return steps;
}

const deeper = (m: Lesson['more'][number], c: Cut): Step => ({
  kind: 'more',
  optional: true,
  label: m.title,
  ...(m.advanced ? { deep: true, level: 3 } : { level: 2 }),
  ...c,
});

/** A paper as steps: the opening, its six parts in order (each screen labelled with its part), then the same ending as a lesson. */
export function toPaperSteps(paper: Paper): Step[] {
  const steps: Step[] = [{ kind: 'intro', optional: false, level: 1, text: [] }];
  for (const k of SECTIONS) {
    const label = SECTION_TITLES[k];
    for (const c of split(paper[k])) {
      if (paper.watch && c.fig?.name === paper.watch.visual && c.text.length) {
        steps.push({ kind: 'body', optional: false, level: 1, label, text: c.text });
        steps.push({ kind: 'body', optional: false, level: 1, label, text: [], fig: c.fig });
      } else {
        steps.push({ kind: 'body', optional: false, level: 1, label, ...c });
      }
    }
  }
  steps.push({ kind: 'take', optional: false, level: 1, text: [] });
  for (const m of paper.more) for (const c of split(m.body)) steps.push(deeper(m, c));
  steps.push({ kind: 'check', optional: false, level: 1, text: [] });
  return steps;
}
