# Content guide

Everything a learner reads lives in YAML files under `content/`. You can add, change, reorder and remove lessons without touching the app.

```
content/
  course.yaml                 the title, the parts, and the order of the lessons
  home/
    home.yaml                 the start page
    visuals.ts                the visual on the start page
  lessons/
    guess/                    one folder per lesson; the folder name is the lesson's id and its web address (#guess)
      lesson.yaml             the words
      visuals.ts              the interactive figures the lesson uses
    tokens/
    ...
```

After any change, run `npm run content:check`. It reads every file and tells you in plain words what is wrong and where. `npm run dev` shows the site and reloads when you save.

## Everyday jobs

| I want to                         | Do this                                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| Fix a sentence                    | Edit the lesson's `lesson.yaml`.                                                                   |
| Add a lesson                      | `npm run new:lesson -- <id> --title "Title" --after <other-id>`, then write it.                    |
| Remove a lesson                   | `npm run remove:lesson -- <id>` shows what would go; add `--yes` to do it.                         |
| Reorder lessons                   | Move the lines under `lessons:` in `content/course.yaml`. Numbers update by themselves.            |
| Rename a lesson's address         | Rename the folder and its line in `course.yaml`. Then search `content/` for `#old-id` links.       |
| Add a figure                      | `npm run new:visual -- <lesson-id> <visual-name>`, then add `- visual: <visual-name>` to the body. |
| Change a part's title or pipeline | Edit `content/course.yaml`.                                                                        |
| Change the start page             | Edit `content/home/home.yaml`.                                                                     |

Lesson numbers are never written in `course.yaml`. They come from the order. If a sentence says "as you saw in lesson 4", that number is hand-written and you must keep it true yourself; `npm run content:check` cannot see it.

## course.yaml

```yaml
title: learnLLMs
description: One or two sentences for search engines and link previews.
parts:
  - title: What a language model does
    pipeline: [text, tokens, vectors, attention, layers, chances, pick a word]
    lessons: [guess, tokens, vectors]
```

- `pipeline` is the row of steps drawn under each lesson heading in that part. A lesson highlights its own step with `focus`.
- `lessons` lists folder names in reading order.

## lesson.yaml

```yaml
title: Tokens # short name for menus
subtitle: Cutting text into numbered pieces # one line under it in menus
heading: First, cut the text into pieces # the big headline
lead: A model cannot read letters. ... # the opening paragraph
focus: tokens # optional: a pipeline step, or [first, last]
body: # the lesson, top to bottom
  - text: A paragraph.
  - visual: tok-ids
  - heading: A section heading
  - text: Another paragraph.
takeaway: The whole lesson in one sentence. # shown as "In one line"
recap: # optional: how it appears on the recap page
  title: Tokens
  text: Text is cut into numbered pieces.
more: # optional: side steps a learner can take or skip
  - title: The maths, gently
    hint: a lookup, nothing more
    body:
      - text: ...
      - formula: “the cat sat” → [ 1, 2, 9 ]
check: # the question that marks the lesson done
  question: Why do real models use word pieces?
  options:
    - Pieces are easier for people to read
    - A small fixed dictionary of pieces can spell any word
  answer: 2 # counts from 1
  why: Shown after the right answer is picked.
```

Only `title`, `subtitle`, `heading`, `lead` and `body` are required. A misspelt field name is an error, so a typo cannot silently hide your text.

### Blocks

Each item in a `body` is one block, written as a single key.

| Block                                             | What it makes                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `- text: ...`                                     | A paragraph.                                                                                |
| `- heading: ...`                                  | A section heading.                                                                          |
| `- visual: name`                                  | An interactive figure from a `visuals.ts` file.                                             |
| `- visual: { name: x, wide: true, props: {...} }` | The same, with the whole screen to itself on a laptop, or with settings handed to its code. |
| `- formula: ...`                                  | A line of maths, set apart in the number font.                                              |
| `- list: [one, two]`                              | A bulleted list.                                                                            |
| `- recap: true`                                   | The list of every lesson with its one-line summary.                                         |
| `- quiz: {...}`                                   | A run of questions with a score (see the `recap` lesson for a full example).                |
| `- html: ...`                                     | Raw HTML, for the rare thing nothing else can do.                                           |

### How a lesson is cut into screens

A `more:` section marked `advanced: true` is opened only by its own link; Continue from the other optional screens walks past it.

A lesson is not one long page. The build cuts it into steps, and the learner sees one at a time and presses Continue.

- A **heading** starts a new screen. A **visual** ends one: it belongs to the text just above it.
- On a laptop the text and its visual share the screen. On a phone they are two screens, text first. `wide: true` gives the visual the whole screen on a laptop too.
- Text that would not fit one phone screen (about 620 characters) continues on the next. A single paragraph is never split, so keep paragraphs under about 600 characters. `npm run content:check` refuses one over 900.
- The first screen is the heading and the lead. "In one line", each part of a recap, the quiz and the check question get screens of their own.
- `more:` sections become optional screens, linked from "In one line".

`npm run test:e2e` checks that every screen fits without scrolling, at every size.

### Writing text

Text is Markdown, kept simple:

- `**bold**` for a new term the first time it appears, `*italic*` for stress, `` `code` `` for token lists and numbers.
- `==words==` paints the yellow highlighter. Use it sparingly: yellow means "being looked at or chosen".
- `[words](https://example.org)` makes a link; outside links open in a new tab. `[words](#tokens)` links to a lesson.
- `<sub>` and `<sup>` work for the maths sections.
- These fill themselves in from the real model, so they are never out of date:

  | Write           | You get                           |
  | --------------- | --------------------------------- |
  | `{{lessons}}`   | the number of lessons             |
  | `{{parts}}`     | the number of parts               |
  | `{{params}}`    | numbers in the tiny model (3,643) |
  | `{{vocab}}`     | tokens it knows (43)              |
  | `{{sentences}}` | sentences in its library (344)    |
  | `{{context}}`   | tokens it reads at once (8)       |

YAML has two habits worth knowing. Text that contains a colon followed by a space, or that starts with a quote, `[`, `{`, `*` or `-`, must be wrapped in double quotes. Long text can simply continue on the next lines, indented.

## Visuals

A lesson's figures live next to its words, in `visuals.ts`:

```ts
import { UI, h } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';

export default defineVisuals({
  'tok-ids': (host) => {
    const f = UI.fig(host, { do: 'Tap a word to see its number', tag: 'real' });
    // build with UI.toks, UI.bars, UI.slider, UI.chips, UI.seg, UI.btn, UI.chart ...
    f.say('What just happened, in one sentence.');
  },
});
```

- The key (`'tok-ids'`) is the name used by `- visual: tok-ids`. Names are unique across the whole course.
- `tag: 'real'` labels the figure "Real model": every number on it must be read from the model (`model()` from `@/visuals/shared`, or the engine in `@/model/engine`). `tag: 'sketch'` labels it "Illustration". Any other text is shown as written, for example `tag: 'Published sizes'`.
- The wording inside a figure (its instruction, labels and the explaining sentence) lives in the `.ts` file, because it is tied to what the code does.
- The building blocks are in `src/ui/parts.ts`, each with a short description. Colours and spacing come from `src/styles/`; see `DESIGN.md`.

## The rules of the course

These are what make it one course rather than sixteen pages.

1. **One running example.** Start from "The cat sat on the ___" unless there is a strong reason not to.
2. **Written for a complete beginner.** Plain words first. The formal name comes after the idea, in bold, once. Maths goes in the optional sections "The maths, gently" and "The maths, in full" (see `docs/brand.md`).
3. **Every idea gets something to touch.** If a section has no visual, ask whether it needs one.
4. **Real where possible, labelled where not.** A figure that shows real model numbers says "Real model"; a simplified drawing says "Illustration".
5. **Check every fact about real models** (sizes, dates, token counts) against the published source before writing it.
6. **Phone first.** Read your change at phone width before you call it done.
7. **Every lesson ends the same way**: a one-line takeaway, then one question with a short reason why.
