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

| Token              | Light                 | Dark                  | Use                                                  |
| ------------------ | --------------------- | --------------------- | ---------------------------------------------------- |
| `--paper`          | `#f5f2ec`             | `#1b1b23`             | the page                                             |
| `--panel`          | `#ece9f4`             | `#23222e`             | trays: the frame of every figure                     |
| `--card`           | `#fffdf9`             | `#2d2c3a`             | cards on a tray or on the page                       |
| `--ink`            | `#2c2a3c`             | `#efecf6`             | text                                                 |
| `--ink2`           | `#565268`             | `#c6c1d5`             | secondary text                                       |
| `--ink3`           | `#6c6780`             | `#a09bb3`             | quiet labels (still 4.5:1 on paper)                  |
| `--mark`           | `#f7dc86`             | `#f0d687`             | the highlighter                                      |
| `--lav`            | `#dfd9f4`             | `#3b3658`             | soft control fill, the check panel                   |
| `--fill`           | `#ab9de6`             | `#8f81d9`             | bars and filled marks                                |
| `--deep`           | `#5a4aae`             | `#bbaef9`             | links, focus rings, chart lines                      |
| `--good` / `--bad` | `#2f8a5c` / `#c9506b` | `#8ed6a8` / `#f393a7` | right and wrong, always with words or a mark as well |

Inside figures only, words are tinted by the job they do in the sentence, and vectors by their kind. These are teaching colours and stay consistent from lesson to lesson.

| Word roles        |                    | Vector kinds  |           |
| ----------------- | ------------------ | ------------- | --------- |
| `--who` peach     | animals and people | `--x` green   | meaning   |
| `--where` seafoam | places             | `--pos` amber | position  |
| `--does` lavender | actions            | `--q` blue    | question  |
| `--food` rose     | food               | `--k` orange  | label     |
| `--how` pistachio | describing words   | `--v` teal    | hand-over |
| `--glue` grey     | small words        | `--z` lilac   | blend     |

Text on any pastel fill is always `--ink` or `--on-mark`, never white.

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

- One reading column, 680px at most. Figures may be marked `wide` to grow past it on large screens.
- Phone first: 390px is the reference. Every page is also checked on a foldable, closed and open and both ways up (iPhone Duo: 466×678 closed, 626×890 open; and a 760×640 open size), and on a laptop.
- A closed foldable is short and wide. Below 700px of height the headlines shrink so the first thing to touch is on the first screen.
- The intro and the live model sit side by side from 760px of width; an open foldable held upright (626px) keeps them stacked so neither column is cramped.
- Side gutters grow to clear the camera cut-out when a phone is on its side.
- From 1180px a lesson list sits on the left. Below that it is a sheet opened from the top bar.
- The strip under the top bar has one segment per lesson: filled when done, yellow for the one you are on.
- Every lesson has the same skeleton: headline, lead, where-you-are row, body with figures, "In one line", folded extras, one question, back and next.

## Figures

- Header: an instruction that starts with a verb on the left, an honesty label on the right ("Real model" with a filled dot, "Illustration" with a dotted ring, or a specific label such as "Published sizes").
- Controls first, result below, and a sentence at the bottom that says what just happened in words and numbers.
- Controls are real buttons and inputs, at least 44px tall on touch screens, with visible focus rings in `--deep`.
- Nothing is told by colour alone: bars have numbers, right and wrong have words.
- Motion is short (about 200ms) and only confirms a change. It is switched off for people who ask for reduced motion.

## Not here

Gradients as decoration, glass effects, emoji, icon fonts, all-caps mono labels, coloured side stripes on cards, pure white, pure black, and any second meaning for yellow.
