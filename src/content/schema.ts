/**
 * The shape of the YAML content files, and the friendly errors shown when a file does not match.
 * This runs at build time only (Node); nothing here ships to the browser.
 *
 *   content/course.yaml              the course: title, parts and the order of lessons
 *   content/home/home.yaml           the start page
 *   content/lessons/<id>/lesson.yaml one lesson
 *   content/papers/papers.yaml       the words of the papers list
 *   content/papers/<id>/paper.yaml   one research paper, explained
 */
import { z } from 'zod';

const text = z.string().trim().min(1, 'must not be empty');
const slug = z.string().regex(/^[a-z][a-z0-9-]*$/, 'use lowercase letters, digits and dashes, starting with a letter');

/* ---------- questions ---------- */

const question = z
  .strictObject({
    question: text,
    options: z.array(text).min(2, 'give at least two options').max(5),
    /** which option is right, counted from 1 */
    answer: z.number().int().min(1, 'answer counts from 1: the first option is 1'),
    /** shown after the right answer is picked */
    why: text,
    /** retry clues, in option order; the right option has an empty string */
    hints: z.array(z.string().trim()).optional(),
  })
  .refine((q) => q.answer <= q.options.length, { message: 'answer points past the last option', path: ['answer'] })
  .refine((q) => !q.hints || (q.hints.length === q.options.length && q.hints.every((hint, i) => (i === q.answer - 1 ? !hint : !!hint))), {
    message: 'give a clue for every wrong option and an empty string for the right answer',
    path: ['hints'],
  });

export type Question = z.infer<typeof question>;

const quiz = z
  .strictObject({
    questions: z.array(question).min(1),
    /** lesson links in question order for topics to revisit */
    topics: z.array(slug).optional(),
    /** closing line by score */
    results: z.strictObject({
      perfect: text,
      good: text,
      start: text,
    }),
    /** score needed for the "good" line */
    good_from: z.number().int().min(1),
    /** lesson marked done when the quiz is finished; defaults to the lesson the quiz sits in */
    completes: slug.optional(),
  })
  .refine((q) => !q.topics || q.topics.length === q.questions.length, {
    path: ['topics'],
    message: 'give one review topic per quiz question',
  });

export type Quiz = z.infer<typeof quiz>;

/* ---------- body blocks ---------- */

const visualRef = z.union([
  slug,
  z.strictObject({
    name: slug,
    /** give the visual the whole screen, also on a laptop where it would otherwise sit beside the text */
    wide: z.boolean().optional(),
    /** free-form settings handed to the visual's code as ctx.props */
    props: z.record(z.string(), z.unknown()).optional(),
  }),
]);

export type Block =
  | { type: 'text'; md: string }
  | { type: 'heading'; md: string }
  | { type: 'visual'; name: string; wide: boolean; props: Record<string, unknown> | null }
  | { type: 'formula'; md: string }
  | { type: 'list'; items: string[] }
  | { type: 'recap' }
  | { type: 'quiz'; quiz: Quiz }
  | { type: 'html'; html: string };

const BLOCK_KEYS = ['text', 'heading', 'visual', 'formula', 'list', 'recap', 'quiz', 'html'] as const;
type BlockKey = (typeof BLOCK_KEYS)[number];

const blockValue: Record<BlockKey, z.ZodType> = {
  text,
  heading: text,
  visual: visualRef,
  formula: text,
  list: z.array(text).min(1),
  recap: z.literal(true, { error: 'write `recap: true`' }),
  quiz,
  html: text,
};

/** A block is written as a one-key map, for example `- text: Hello` or `- visual: guess-you`. */
const block = z.record(z.string(), z.unknown()).transform((raw, ctx): Block => {
  const keys = Object.keys(raw);
  const key = keys[0] as BlockKey | undefined;
  if (keys.length !== 1 || !key || !BLOCK_KEYS.includes(key)) {
    ctx.addIssue({
      code: 'custom',
      message: `a block needs exactly one of: ${BLOCK_KEYS.join(', ')} (found: ${keys.join(', ') || 'nothing'})`,
    });
    return z.NEVER;
  }
  const parsed = blockValue[key].safeParse(raw[key]);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) ctx.addIssue({ code: 'custom', message: issue.message, path: [key, ...issue.path] });
    return z.NEVER;
  }
  const v = parsed.data;
  switch (key) {
    case 'text':
      return { type: 'text', md: v as string };
    case 'heading':
      return { type: 'heading', md: v as string };
    case 'formula':
      return { type: 'formula', md: v as string };
    case 'html':
      return { type: 'html', html: v as string };
    case 'list':
      return { type: 'list', items: v as string[] };
    case 'recap':
      return { type: 'recap' };
    case 'quiz':
      return { type: 'quiz', quiz: v as Quiz };
    case 'visual': {
      const ref = v as z.infer<typeof visualRef>;
      return typeof ref === 'string'
        ? { type: 'visual', name: ref, wide: false, props: null }
        : { type: 'visual', name: ref.name, wide: ref.wide ?? false, props: ref.props ?? null };
    }
  }
});

const body = z.array(block);

/** optional side steps, such as "The maths, gently" */
const more = z
  .array(
    z.strictObject({
      title: text,
      hint: text.optional(),
      /** for readers who want the real formulas: only its own link opens it, Continue walks past it */
      advanced: z.boolean().optional(),
      body,
    }),
  )
  .default([]);

/* ---------- a lesson ---------- */

export const lessonSchema = z.strictObject({
  /** short name, used in menus: "Tokens" */
  title: text,
  /** one line under the short name in menus */
  subtitle: text,
  /** the big heading on the lesson page */
  heading: text,
  /** the opening paragraph */
  lead: text,
  /** which steps of the part's pipeline this lesson is about: one name, or [first, last] */
  focus: z.union([text, z.tuple([text, text])]).optional(),
  /** earlier lessons that help first, shown as "Easier after" on the first screen */
  needs: z.array(slug).default([]),
  body,
  /** the "In one line" summary */
  takeaway: text.optional(),
  /** how the lesson appears in the recap list; defaults to title + takeaway */
  recap: z.strictObject({ title: text.optional(), text: text.optional() }).optional(),
  more,
  /** the question that marks the lesson done */
  check: question.optional(),
});

export type LessonFile = z.infer<typeof lessonSchema>;

/* ---------- a research paper, explained ---------- */

/** The parts of an explainer, in the order they are read. Every paper has all six. */
export const SECTIONS = ['question', 'obstacle', 'idea', 'works', 'found', 'limits'] as const;
export type Section = (typeof SECTIONS)[number];

/** The label shown above every screen of a part, and in the row under the headline. */
export const SECTION_TITLES: Readonly<Record<Section, string>> = {
  question: 'The question',
  obstacle: 'Why it was hard',
  idea: 'The idea',
  works: 'See it work',
  found: 'What they found',
  limits: 'What it left open',
};

/** Where in the paper something is said. Checked, so a source can always be found again. */
export const WHERE =
  /^(Abstract|Title page|Conclusion|Appendix( [A-Z])?|(Section|Table|Figure|Equation|Footnote|Algorithm) [0-9A-Z][0-9A-Za-z.]*(, row [A-Za-z0-9() -]+)?)$/;

const source = z
  .strictObject({
    /** a place in the paper ("Section 3.2.1", "Table 2", "Table 3, row (A)"), or free text when `url` names another source */
    where: text,
    /** the source's own words, copied exactly, so anyone can check the claim */
    quote: text.max(320, 'keep a quote under 320 characters').optional(),
    /** the author's plain-language paraphrase of the source */
    summary: text.max(320, 'keep a summary under 320 characters').optional(),
    /** only for a source that is not the paper itself */
    url: z.url().optional(),
  })
  .refine((s) => !!s.quote !== !!s.summary, { message: 'give exactly one of quote or summary' })
  .refine((s) => !!s.url || WHERE.test(s.where), {
    message:
      'write the place as "Section 3.2", "Table 2", "Figure 1", "Equation 1", "Footnote 4", "Abstract", "Conclusion", "Title page" or "Appendix"',
    path: ['where'],
  });

export type Source = z.infer<typeof source>;

export const paperSchema = z.strictObject({
  /** the title of the paper, as published */
  title: text,
  /** one line in plain words: what the paper is about */
  subtitle: text,
  /** the big heading on the page */
  heading: text,
  /** the opening paragraph */
  lead: text,
  paper: z.strictObject({
    authors: z.array(text).min(1),
    year: z.number().int().min(1900).max(2100),
    /** where it was published: "NeurIPS 2017" */
    venue: text.optional(),
    /** the address a reader should open to read the paper */
    url: z.url(),
    /** the version that was read to write this page: "arXiv v7, 2 August 2023" */
    version: text,
    /** the day every source below was last checked against the paper, as YYYY-MM-DD */
    checked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'write the date as YYYY-MM-DD'),
  }),
  /** lessons of the course that help before reading this page */
  needs: z.array(slug).default([]),
  /** every place in the paper that the text points to with [[name]] */
  sources: z.record(slug, source),
  /** optional short name for Contents */
  topic: text.optional(),
  /** preview action on the opener pointing to a main-path figure */
  watch: z.strictObject({ label: text, visual: slug }).optional(),
  question: body,
  obstacle: body,
  idea: body,
  works: body,
  found: body,
  limits: body,
  /** the "In one line" summary */
  takeaway: text,
  more,
  /** the question that marks the paper done */
  check: question,
});

export type PaperFile = z.infer<typeof paperSchema>;

/* ---------- the list of papers ---------- */

export const papersSchema = z.strictObject({
  /** short name, used for links to the list: "Papers, explained" */
  title: text,
  heading: text,
  lead: text,
  /** papers that are not written yet, shown as compact rows under the list */
  planned: z
    .array(
      z.strictObject({
        /** the short name people use: "LoRA" */
        name: text,
        /** the year its first version was posted (arXiv v1) */
        year: z.number().int().min(1900).max(2100),
        /** where the paper can be opened; it is how the name and year were checked */
        url: z.url(),
        /** the one lesson it goes with */
        lesson: slug,
      }),
    )
    .default([]),
});

export type PapersFile = z.infer<typeof papersSchema>;

/* ---------- the course ---------- */

export const courseSchema = z.strictObject({
  title: text,
  /** one or two sentences for search engines and link previews */
  description: text,
  /** the tracks of the course, in order: the tabs of the lesson list. A part without `track` belongs to the first */
  tracks: z.array(text).min(1).optional(),
  parts: z
    .array(
      z.strictObject({
        title: text,
        /** one of `tracks`; left out, the part belongs to the first track */
        track: text.optional(),
        /** the steps drawn under each lesson heading in this part */
        pipeline: z.array(text).min(2),
        /** lesson folder names, in reading order */
        lessons: z.array(slug).min(1),
      }),
    )
    .min(1),
});

export type CourseFile = z.infer<typeof courseSchema>;

/* ---------- the start page ---------- */

export const homeSchema = z.strictObject({
  heading: text,
  lead: text,
  /** extra words for the About panel, kept off the one-screen start page */
  about: text.optional(),
  /** label of the main button before any lesson is done */
  start_label: text,
  facts: z.array(z.strictObject({ value: text, label: text })).default([]),
  demo: z.strictObject({ label: text, visual: slug }),
  journey: z.strictObject({ heading: text, text: text }),
  colophon: text,
});

export type HomeFile = z.infer<typeof homeSchema>;
