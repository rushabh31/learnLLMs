/**
 * npm run new:lesson -- <id> --title "Short title" [--part 3] [--after <lesson-id>]
 *
 * Makes content/lessons/<id>/ with a starter lesson.yaml, visuals.ts and figures.css, an empty tests/unit/lessons/<id>.test.ts,
 * and adds the lesson to content/course.yaml.
 * Without --part or --after the lesson goes at the end of the last part.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { args, fail, find, lessonDir, lessonsOf, readCourse, testFile, validId, writeCourse } from './lib';

const { words, opt } = args();
const id = words[0];
if (!id) fail('Usage: npm run new:lesson -- <id> --title "Short title" [--part 3] [--after <lesson-id>]');
if (!validId(id) || id === 'home')
  fail(`"${id}" cannot be a lesson id. Use lower-case letters, digits and dashes, starting with a letter.`);
if (existsSync(lessonDir(id))) fail(`content/lessons/${id}/ already exists.`);

const title = opt.title ?? id[0].toUpperCase() + id.slice(1).replace(/-/g, ' ');
const { doc, parts } = readCourse();
if (find(parts, id)) fail(`"${id}" is already listed in content/course.yaml.`);

let part = parts.length - 1;
let at = lessonsOf(parts[part]).items.length;
if (opt.after) {
  const where = find(parts, opt.after);
  if (!where) fail(`--after ${opt.after}: there is no such lesson in content/course.yaml.`);
  [part, at] = [where[0], where[1] + 1];
} else if (opt.part) {
  part = Number(opt.part) - 1;
  if (!Number.isInteger(part) || !parts[part]) fail(`--part ${opt.part}: the course has parts 1 to ${parts.length}.`);
  at = lessonsOf(parts[part]).items.length;
}
const pipeline = (parts[part].toJSON() as { pipeline?: string[] }).pipeline ?? [];
const visual = `${id}-demo`;

const yaml = `# Lesson: ${title}
# How this file works: docs/content-guide.md. Check your edits with: npm run content:check

title: ${JSON.stringify(title)}
subtitle: One line for the lesson list
heading: The big headline of the lesson
lead: Two or three plain sentences that say what the learner will find out, with the **new word** in bold.
${pipeline.length ? `focus: ${JSON.stringify(pipeline[0])}\n` : ''}body:
  - text: Start from the running example, "The cat sat on the ___", and say one thing in plain words.
  - visual: ${visual}
  - text: Say what the learner just saw, and what it means.
takeaway: The whole lesson in one sentence.
recap:
  text: The same idea in a dozen words, for the recap page.
more:
  - title: The maths, gently
    hint: a few words about what is inside
    body:
      - text: The formal version, one symbol at a time.
      - formula: y = f(x)
check:
  question: One question that tests the main idea?
  options:
    - A tempting wrong answer
    - The right answer
    - Another wrong answer
  answer: 2
  why: One or two sentences on why that is right.
`;

const ts = `/* Visuals for the lesson "${id}". Names here are used by "- visual: name" in lesson.yaml. */
import * as LM from '@/model/engine';
import { UI, h } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';

export default defineVisuals({
  '${visual}': (host) => {
    const f = UI.fig(host, { do: 'Tap a word to change the sentence', tag: 'real' });
    const words = ['cat', 'dog', 'bird', 'boy'];
    let who = words[0];
    const sentence = h('div');
    const box = h('div.pad');
    const bars = UI.bars(box, { lw: '4.2em' });
    const draw = (): void => {
      const ctx = ['the', who, 'sat', 'on', 'the'];
      UI.set(sentence, UI.toks([...ctx, '?']));
      const p = model().next(ctx);
      const best = LM.top(p, 1)[0];
      bars.set(UI.topItems(p, 5, best.w));
      f.say('After “the ' + who + ' sat on the”, the model’s first guess is <b>' + best.w + '</b>.');
    };
    UI.add(f.body, [
      UI.chips(words, who, (w) => {
        who = w;
        draw();
      }),
      sentence,
    ]);
    f.side.appendChild(box);
    draw();
  },
});
`;

mkdirSync(lessonDir(id), { recursive: true });
writeFileSync(join(lessonDir(id), 'lesson.yaml'), yaml);
writeFileSync(join(lessonDir(id), 'visuals.ts'), ts);
writeFileSync(
  join(lessonDir(id), 'figures.css'),
  `/* Styles of this lesson's figures, loaded only with them. Scope every rule by [data-fig='${id}-...']. Limit: 2 kB gzipped. */\n`,
);
if (!existsSync(testFile(id))) {
  mkdirSync(join(testFile(id), '..'), { recursive: true });
  writeFileSync(
    testFile(id),
    `/** The numbers the lesson "${id}" quotes about our model, and the formulas of its advanced section. */
import { it } from 'vitest';

it.todo('pin every number the prose quotes, computed through content/lessons/${id}/recipe.ts');
`,
  );
}
lessonsOf(parts[part]).items.splice(at, 0, doc.createNode(id));
writeCourse(doc);

console.log(
  `Made content/lessons/${id}/ (lesson.yaml, visuals.ts, figures.css), tests/unit/lessons/${id}.test.ts and added "${id}" to part ${part + 1} of content/course.yaml.`,
);
console.log('Next: write the lesson in lesson.yaml, then run "npm run dev" to see it and "npm run content:check" to check it.');
