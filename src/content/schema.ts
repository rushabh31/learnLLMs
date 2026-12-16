/**
 * The shape of the YAML content files, and the friendly errors shown when a file does not match.
 * This runs at build time only (Node); nothing here ships to the browser.
 *
 *   content/course.yaml              the course: title, parts and the order of lessons
 *   content/home/home.yaml           the start page
 *   content/lessons/<id>/lesson.yaml one lesson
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
  })
  .refine((q) => q.answer <= q.options.length, { message: 'answer points past the last option', path: ['answer'] });

export type Question = z.infer<typeof question>;

const quiz = z.strictObject({
  questions: z.array(question).min(1),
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
  body,
  /** the "In one line" summary */
  takeaway: text.optional(),
  /** how the lesson appears in the recap list; defaults to title + takeaway */
  recap: z.strictObject({ title: text.optional(), text: text.optional() }).optional(),
  /** optional side steps, such as "The maths, gently" */
  more: z
    .array(
      z.strictObject({
        title: text,
        hint: text.optional(),
        /** for readers who want the real formulas: only its own link opens it, Continue walks past it */
        advanced: z.boolean().optional(),
        body,
      }),
    )
    .default([]),
  /** the question that marks the lesson done */
  check: question.optional(),
});

export type LessonFile = z.infer<typeof lessonSchema>;

/* ---------- the course ---------- */

export const courseSchema = z.strictObject({
  title: text,
  /** one or two sentences for search engines and link previews */
  description: text,
  parts: z
    .array(
      z.strictObject({
        title: text,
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
