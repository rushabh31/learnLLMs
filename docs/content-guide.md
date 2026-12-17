# Content guide

Everything a learner reads lives in YAML files under `content/`. You can add, change, reorder and remove lessons without touching the app.

```
content/
  course.yaml                 the title, the parts, and the order of the lessons
  home/
    home.yaml                 the start page
    visuals.ts                the visual on the start page
  lessons/
    guess/                    one folder per lesson; the folder name is the lesson's id and its web address (/lessons/guess/)
      lesson.yaml             the words
      visuals.ts              the interactive figures the lesson uses
    tokens/
    ...
  papers/
    papers.yaml               the words of the papers list
    <id>/                     one folder per research paper, explained (see "Papers" below)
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
title: decodeLLMs
description: One or two sentences for search engines and link previews.
tracks: [Foundations, Scientist] # optional: the tabs of the lesson list
parts:
  - title: What a language model does
    pipeline: [text, tokens, vectors, attention, layers, chances, pick a word]
    lessons: [guess, tokens, vectors]
  - title: The data
    track: Scientist
    pipeline: [collect, clean]
    lessons: [clean]
```

- `pipeline` is the row of steps drawn under each lesson heading in that part. A lesson highlights its own step with `focus`.
- `lessons` lists folder names in reading order.
- `tracks` names the tabs of the lesson list, in order. `track` puts a part under one of them; a part without it belongs to the first. One track holds at most 16 lessons and 5 parts, which is what fits one screen.

## lesson.yaml

```yaml
title: Tokens # short name for menus
subtitle: Cutting text into numbered pieces # one line under it in menus
heading: First, cut the text into pieces # the big headline
lead: A model cannot read letters. ... # the opening paragraph
focus: tokens # optional: a pipeline step, or [first, last]
needs: [guess] # optional: ids of earlier lessons this one builds on, shown on its first screen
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

Beside `lesson.yaml`, a lesson's folder may hold three files, and it has one test file elsewhere:

| File                              | What it is                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------- |
| `visuals.ts`                      | the lesson's figures                                                               |
| `figures.css`                     | their styles, imported by `visuals.ts`, every rule scoped by `[data-fig='name']`   |
| `recipe.ts`                       | the maths and training its figures run, no DOM, shared with the lesson's unit test |
| `tests/unit/lessons/<id>.test.ts` | pins every number about our model that the lesson's words quote                    |

`npm run new:lesson` makes all of them except `recipe.ts`.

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

The reader chooses a depth: Idea walks the body, Closer adds the `more:` sections, and In full adds the one marked `advanced: true`. Any section can still be opened from its link. A lesson has at most three `more:` sections, at most one of them advanced, and at most 24 screens in all.

A lesson is not one long page. The build cuts it into steps, and the learner sees one at a time and presses Continue.

- A **heading** starts a new screen. A **visual** ends one: it belongs to the text just above it.
- On a laptop the text and its visual share the screen. On a phone they are two screens, text first. `wide: true` gives the visual the whole screen on a laptop too.
- Text that would not fit one phone screen (about 620 characters) continues on the next. A single paragraph is never split, so keep paragraphs under about 600 characters. `npm run content:check` refuses one over 900.
- The first screen is the heading and the lead. "In one line", each part of a recap, the quiz and the check question get screens of their own.
- `more:` sections become optional screens, linked from "In one line".

`npm run test:e2e` checks that every screen fits without scrolling, at every size. While you work on one or two lessons, name them and it only opens those: `E2E_ONLY=tokens,shrink npm run test:e2e -- --project=phone-safari --project=laptop`.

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

## Papers

Start with the [paper authoring guide](paper-authoring.md) for the storyboard, visual design at each depth and review checklist. The technical reference below covers the files and fields.

A paper explainer is one folder in `content/papers/`. The folder name is the paper's id and its web address: `content/papers/my-paper/` is read at `/papers/my-paper/`. Every folder with a `paper.yaml` is a paper, so there is no list to add it to. The list page sorts them by year, then title; `papers.yaml` holds its `title`, `heading` and `lead`, and the papers that are planned but not written.

### Planned papers

```yaml
planned:
  - { name: Adam, year: 2014, url: 'https://arxiv.org/abs/1412.6980', lesson: learn }
```

Each entry is one row under "Planned next", sorted by year. `name` is the short name people use, `year` is the year of the first arXiv version, `url` is where you checked both (it is not shown) and `lesson` is the id of the lesson it goes with. `planned` can be left out. The check refuses an unknown lesson and a planned URL that matches a published paper. The shelf sets two published cards or six planned rows per page. When you write a planned paper, remove its row.

What goes in each part, how to source it and which figures to draw is in `docs/brand.md`, "Papers". This section is how the file works.

### paper.yaml

```yaml
title: Attention Is All You Need # as published
subtitle: The paper that introduced the transformer # one line, shown in the list
heading: The paper that let words look straight at each other # the big headline
lead: In 2017, eight researchers asked ... [[venue]]. # the opening paragraph
paper:
  authors: [Ashish Vaswani, Noam Shazeer] # all of them, as printed
  year: 2017
  venue: NeurIPS 2017 # optional
  url: https://arxiv.org/abs/1706.03762 # where a reader can open the paper
  version: arXiv version 7, 2 August 2023 # the version you read
  checked: '2026-12-16' # the day you checked every source, as YYYY-MM-DD
needs: [vectors, context] # optional: ids of lessons that help first
sources:
  venue:
    where: Title page
    quote: 31st Conference on Neural Information Processing Systems (NIPS 2017), Long Beach, CA, USA.
question: # the six parts, each a list of blocks, like a lesson's body
  - heading: Does a model have to read in a queue?
  - text: ...
obstacle: [...]
idea: [...]
works: [...]
found: [...]
limits: [...]
takeaway: The whole paper in one or two sentences.
more: # optional side steps, the same as in a lesson
  - title: The maths, gently
    hint: the one equation, piece by piece
    body:
      - text: ...
check: # the question that marks the paper done
  question: What did the Transformer take out of earlier translation models?
  options:
    - Attention
    - Reading the words one at a time, in order
  answer: 2
  why: Shown after the right answer is picked.
```

Everything is required except `paper.venue`, `needs`, `more`, `topic` and `watch`. Use `topic` for a shorter Contents title when the official title is long. Define `watch: { label: "Try the idea", visual: example-figure }` to link the opener to a figure on the main path. The figure gets its own screen. A `more` section titled “The maths, gently” also gets a Maths link in the opener. The link takes readers straight to the worked example at any depth. Long linked paper titles wrap inside the opening panel. All six parts must have something in them, and `idea` or `works` must hold at least one visual. Blocks are the ones listed under "Blocks", without `recap` and `quiz`.

Paper readers have the same three depths as lesson readers. Continue follows the six main sections at Idea. Closer includes ordinary `more:` sections, and In full also includes the section marked `advanced: true`. The summary links open any optional section at any depth, including its figures. Changing depth there preserves the current screen and figure settings.

The Transformer explainer uses a sample translation to distinguish reading a complete input, training with known target words and generating one new word at a time. The closing check applies that distinction to a fresh example. Its `hints` array contains a retry clue for each wrong answer and an empty string for the correct one.

Its figures keep three sources of evidence distinct.

- The relay counts links, with a replay that follows the chosen route. The stack shows how the encoder feeds the decoder and how their layers change from base to big. The position-stamp waves compute the paper's sine and cosine formula at the tiny model's width.
- The direct-attention view, position shuffle and Equation 1 use the running tiny model. Compare the same “mat” probability across shuffles and the same attention row as Equation 1 scores, scales, normalises and blends.
- The translation results compare Table 2 scores and estimated training cost. The head-count experiment shows Table 3 development scores at the five measured head counts. The abstract labels the quotation and plain reading, and keeps the selected phrase as you switch between them.

### Sources and markers

- A source has a `where` and exactly one of `quote` (verbatim) or `summary` (a paraphrase in plain words). Each has a limit of 320 characters. `where` is a place in the paper: `Abstract`, `Title page`, `Conclusion`, `Appendix`, `Appendix B`, or one of `Section`, `Table`, `Figure`, `Equation`, `Footnote`, `Algorithm` with its number (`Section 3.2`), optionally with a row (`Table 3, row (E)`).
- For something that is not in the paper itself, add `url:` with the other source's address. `where` is then free text.
- Source names are lower-case with dashes. `ours` is taken.

| Write      | You get                                                                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[[name]]` | a chip with the source's `where`. Tapping it shows the labelled quotation or paraphrase and a link to its source. `name` must be listed under `sources`. |
| `[[ours]]` | nothing on the page. It tells the check that a number beside it is from our own small model.                                                             |

The check fails on a lead, takeaway, check question (with its options and `why`), paragraph, heading or list item that has a digit and no marker. Numbers that come from a `{{variable}}` do not count. Besides the variables listed under "Writing text", there are `{{papers}}` (how many papers there are), `{{width}}` (numbers per word in our model, 16), `{{heads}}` (its heads, 2), `{{headwidth}}` (numbers per head, 8) and `{{switches}}` (the width of its thinking layer, 32).

`[words](#papers)` links to the list and `[words](#papers/<id>)` to a paper, from a lesson or from another paper.

### Commands

| I want to      | Do this                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------- |
| Add a paper    | `npm run new:paper -- <id> --title "Title" --url <address> --year 2021`, then write it.           |
| Check it       | `npm run content:check`                                                                           |
| Remove a paper | Delete its folder. Then search `content/` for `#papers/<id>` links.                               |
| Add a figure   | Add it inside `defineVisuals` in the paper's own `visuals.ts`, then `- visual: <name>` in a part. |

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

These are what make it one course rather than a pile of pages.

1. **One running example.** Start from "The cat sat on the ___" unless there is a strong reason not to.
2. **Written for a complete beginner.** Plain words first. The formal name comes after the idea, in bold, once. Maths goes in the deeper sections, "The maths, gently" and "The maths, in full" (see `docs/brand.md`, section 6).
3. **Every idea gets something to touch.** If a section has no visual, ask whether it needs one.
4. **Real where possible, labelled where not.** A figure that shows real model numbers says "Real model"; a simplified drawing says "Illustration".
5. **Check every fact about real models** (sizes, dates, token counts) against the published source before writing it.
6. **Phone first.** Read your change at phone width before you call it done.
7. **Every lesson ends the same way**: a one-line takeaway, then one question with a short reason why.

### How it works illustrations

A lesson can add a `concept.yaml` beside `lesson.yaml`. The illustration appears in
the opening screen and leaves the lesson’s screen numbers and figure links intact.
It is labelled Illustration because its numbers can be small, worked examples.
When the example looks up actual data from the course model, verify the numbers
against that model.

Author three `frames` in order. Each has a `label`, one to four `tiles`, and a short
`caption`. Start with a familiar `prediction` question before revealing the answer.
Idea shows the first and last frame. Closer includes the middle frame and diagram
quantities. In full names the terms with `trace.words` and shows the complete equation on the
final frame. The substitution, changed term, and result
are joined directly, so preserve any leading or trailing spaces in their strings.

The diagram `kind` can be `rank` (one numeric value per tile and a `unit` of `percent`,
`odds`, or `votes` for ranked frames), `lookup` (cells),
`pipeline` (linked tiles), `plot` (one numeric value per frame), `branch` (choices),
or `patch` (nine pixel values from 0 to 100, in row order). Use the same worked
example throughout, with short tiles that fit when the diagram shows one frame
on a phone. Run `npm run content:check` to validate the YAML.
