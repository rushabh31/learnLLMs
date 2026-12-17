# Design

The record of how the course looks and why. The values live in `src/styles/tokens.css`; this file explains them.

## The idea

A quiet table in morning light. The learner sits down with one sentence and a small machine, and nothing else on the table asks for attention.

- **Oat paper** is the page. Warm, never white, easy on the eyes for a long read.
- **Lilac trays** hold everything you can touch. If it sits on lilac, it is interactive.
- **Cream cards** sit on the trays and carry results.
- **Butter yellow is the highlighter, and it has one meaning: being looked at or chosen.** The blank in the sentence, the selected token, the winning bar, the current step, the next lesson. It is never decoration.

Dark mode is the same table in the evening, by lamplight: the same hues, lower and warmer, not an inverted screen.

## Colour

Each colour is written once in `tokens.css` as `light-dark(light, dark)`.

| Token              | Light                 | Dark                  | Use                                                  |
| ------------------ | --------------------- | --------------------- | ---------------------------------------------------- |
| `--paper`          | `#f5f2ec`             | `#16161d`             | the page                                             |
| `--panel`          | `#ece9f4`             | `#242331`             | trays: the frame of every figure                     |
| `--card`           | `#fffdf9`             | `#33324a`             | cards on a tray or on the page                       |
| `--ink`            | `#2c2a3c`             | `#f2eff8`             | text                                                 |
| `--ink2`           | `#565268`             | `#cfcadd`             | secondary text                                       |
| `--ink3`           | `#6c6780`             | `#b0abc2`             | quiet labels, on paper, panel and card only          |
| `--mark`           | `#f7dc86`             | `#f0d687`             | the highlighter                                      |
| `--on-mark`        | `#2c2a3c`             | `#1f1d30`             | text on the highlighter and on pastels               |
| `--mark-soft`      | yellow at 40%         | yellow at 14%         | a tinted "selected" area that holds text             |
| `--lav`            | `#dfd9f4`             | `#474170`             | soft control fill, the check panel                   |
| `--fill`           | `#ab9de6`             | `#9d8fe8`             | bars and filled marks                                |
| `--deep`           | `#5a4aae`             | `#c3b7fb`             | links, focus rings, chart lines                      |
| `--good` / `--bad` | `#2f8a5c` / `#c9506b` | `#8ed6a8` / `#f393a7` | right and wrong, always with words or a mark as well |

In the dark the three surfaces step by about 20% each (paper, panel, card), so a tray reads as a tray without relying on hairlines.

Four rules keep every word readable in both themes. `tests/e2e/contrast.spec.ts` measures them on every screen.

1. Text is never dimmed with `opacity`. A quieter state uses `--ink2` or `--ink3` and a dashed or outlined shape.
2. `--ink3` is only used on paper, panel and card. On `--lav`, on token tiles and on any yellow tint use `--ink2` or `--ink`.
3. Text on solid `--mark` is `--on-mark`. Text never sits on a partly transparent yellow, except `--mark-soft`, where it is `--ink` or `--ink2`. In the dark the highlighter behind words (`mark`) is a full chip, not a half-height stroke.
4. Text drawn on a role or vector pastel (`--who`, `--z`, ...) is `--on-mark`.

Inside figures only, words are tinted by the job they do in the sentence, and vectors by their kind. These are teaching colours and stay consistent from lesson to lesson.

| Word roles        |                    | Vector kinds  |           |
| ----------------- | ------------------ | ------------- | --------- |
| `--who` peach     | animals and people | `--x` green   | meaning   |
| `--where` seafoam | places             | `--pos` amber | position  |
| `--does` lavender | actions            | `--q` blue    | question  |
| `--food` rose     | food               | `--k` orange  | label     |
| `--how` pistachio | describing words   | `--v` teal    | hand-over |
| `--glue` grey     | small words        | `--z` lilac   | blend     |

## Type

| Role                              | Family                                | Notes                                                             |
| --------------------------------- | ------------------------------------- | ----------------------------------------------------------------- |
| Headlines, takeaways, big numbers | Newsreader (variable), weight 500     | a bookish serif: this is something to read, not an app to operate |
| Body and interface                | Atkinson Hyperlegible Next (variable) | designed for legibility; 17px on phones, 18px from 900px          |
| Tokens and numbers                | Atkinson Hyperlegible Mono (variable) | anything the model sees or produces is set in mono                |

All three are self-hosted. Labels are sentence case. There are no all-caps eyebrow labels.

## Shape and depth

- Trays have a 20px radius, cards 12px, tokens and buttons are softer still. Nothing has a sharp corner.
- Things rest on the table. Shadows are short, tinted lilac and paired with a hairline, so cards feel placed, not floating.
- Token tiles have a painted lower edge, like a wooden letter tile, tinted by word role.

## Layout

The [lesson and paper reader](docs/mobile-reader.md) keeps the top bar and pager in view. The active pane can scroll vertically when browser controls, safe areas or enlarged text leave less room. Each pane has one scroll area.

- A lesson is a row of **steps**, one on screen at a time, on a page of its own: a step's address is the lesson's plus its number (`/lessons/learn/#4`). A step is a few sentences, a figure, or both. A paper explainer is laid out the same way, with the name of its part above each step and a small chip after each claim that opens its source.
- At 960 × 600px of usable stage space, words sit on the left and the figure on the right. At 770 × 400px, lesson introductions and compact figures can already share the stage. Check every result and control in the smaller pane before adding a figure to this group in `layout.css`. Otherwise Continue moves between two **faces**, showing the words first and then the figure on the whole stage.
- A figure marked `wide: true` keeps its faces on a laptop too, so it gets the whole stage.
- Every lesson has the same order: headline, lead and where-you-are row; the body; "In one line"; one question. "The maths, gently", "The maths, in full" and "In real LLMs" are deeper steps that hang off "In one line" and lead on to the question.
- Choose Idea, Closer or In full to set how far Continue walks. The depth button shows the level by name, with small bars when space allows. Progress uses dots on wide screens and a step counter on narrow screens.
- Continue is also the right arrow, Page Down and a swipe to the left; Back is the reverse, and the browser's own Back button works.
- Start at 390px wide. Check the phone, folded, unfolded and laptop sizes in `playwright.config.ts`. The [mobile checks](docs/mobile-testing.md) also exercise short windows and safe areas. Every control, explanation and final result must remain reachable.
- A closed foldable is short and wide. Type steps down when the stage is short, and on a short, wide stage the question and its answers sit side by side.
- The [start page](docs/mobile-home.md) stacks the introduction and live model on narrow screens and places them side by side when space permits. Both scroll together beneath the header. About opens a popover.
- Side gutters grow to clear the camera cut-out when a phone is on its side.
- The top bar groups the wordmark, the Course and Papers links, and two controls. Underline the active section. Below 720px, centre the links between the wordmark and controls, hide the lesson count and show Contents as an icon. The theme switch and Contents keep their 38px targets down to 320px.
- The papers page groups cards by year. The headline, year choices and current shelf share one vertical scroll area.
- Contents opens a full sheet on phones and a centred panel on larger screens. It opens on the current lesson track or the Papers tab. The tabs and close button stay visible while the list scrolls.
- Only lesson pages show the progress strip under the top bar. Each segment represents one lesson, filled when done, yellow for the one you are on. The pager's dots do the same for the steps of this lesson.
- Without JavaScript there are no steps: each page is one article that scrolls.

On the first visit, a single choice in a native dialog sets the reading depth and opens the requested page and step. Escape enters at Idea. The depth button remains available on the start page, the papers list and each pager. On a narrow pager, a step counter keeps the button label visible.

## Figures

- Header: an instruction that starts with a verb on the left, an honesty label on the right ("Real model" with a filled dot, "Illustration" with a dotted ring, or a specific label such as "Published sizes").
- Three parts below it: the body (controls), the side (the result), and a sentence that says what just happened in words and numbers. They stack in a tall pane and sit in two columns in a short, wide one.
- A figure fits its pane at every tested size, before and after its controls are used. Make it fit by layout, by showing one panel at a time, or by saying less, never by scaling it down or hiding parts.
- Controls are real buttons and inputs, comfortable to touch, with visible focus rings in `--deep`.
- Nothing is told by colour alone: bars have numbers, right and wrong have words.

The start page draws paths from the sentence tiles to the model’s top guess. Tapping a word reruns the model. Closer shows the two leading chances, and In full walks through the top guess’s softmax calculation. The paths move after a word changes and stay still when reduced motion is enabled.

## Motion

- Motion follows something the learner did and shows that change: the next step slides in from the side you are going to, a bar glides to its new length, a right answer draws its tick.
- Lesson motion lasts 200 to 600ms. Anything longer is stepped by the learner or has a Pause.
- The start page plays the brand kit’s 2.4s wordmark sequence once, after the initial depth choice. The letters rise in nine groups 62ms apart and settle after 1.066s. On other pages only hover or keyboard focus starts the motion. The name stays readable and the yellow blank stays fixed.
- It is all switched off for people who ask for reduced motion, in CSS and in code.

## Not here

Gradients as decoration, glass effects, emoji, icon fonts, all-caps mono labels, coloured side stripes on cards, pure white, pure black, and any second meaning for yellow.

Voice, notation and the rules for new content are in `docs/brand.md`.
