# decodeLLMs: style and brand guide

Everything that is added to decodeLLMs follows this guide: lessons, optional maths, figures, and any page that carries the name. It is written for people and for Claude agents, and it should answer your question without you having to ask anyone.

Three other files go with it. This guide points to them instead of repeating them.

| File                    | What it settles                                               |
| ----------------------- | ------------------------------------------------------------- |
| `PRODUCT.md`            | who the course is for and what it promises                    |
| `DESIGN.md`             | how it looks and why (the idea behind the colours and layout) |
| `docs/content-guide.md` | how the YAML files work, field by field                       |
| `CLAUDE.md`             | the rules in short form, and the commands                     |

**When a document and the code disagree, the code is right.** Every value below was read from the code on the date this guide was written. The source of each is named, so you can check it: `src/styles/tokens.css` (colours, type, measures), `src/styles/layout.css` and `parts.css` (sizes), `src/content/schema.ts` and `steps.ts` (what a lesson may contain and how it is cut), `tests/e2e/fit.spec.ts` and `contrast.spec.ts` (what is enforced), `playwright.config.ts` (screen sizes).

## Contents

1. What decodeLLMs is
2. Name and wordmark
3. Voice
4. The running example
5. A lesson, and how it becomes screens
6. Three depths: Idea, Closer, In full
7. Maths: notation and typesetting
8. Figures
9. Colour
10. Type
11. Space, shape and touch
12. Motion
13. Accessibility
14. Papers
15. Templates
16. Before you publish

---

## 1. What decodeLLMs is

A course of short lessons that explains large language models to people who have never studied them. It follows one sentence, "The cat sat on the \_\_\_", through a real transformer with 3,643 numbers that runs and trains in the reader's browser.

**The reader** is a curious adult with no maths and no programming, often on a phone, reading alone for about five minutes at a time. They learn by touching things. A second reader has appeared since: someone who does know some maths and wants to see the real formulas. They are served by optional steps, never by the lesson itself (section 6).

**Three promises** decide most questions:

1. One sentence carries the whole course.
2. Every idea can be touched, and real numbers beat made-up ones.
3. We never blur what is real and what is a drawing. "Real model" means computed by the model on this page, right now.

The feel is a quiet table in morning light: one sentence, one small machine, nothing else asking for attention (`DESIGN.md`, "The idea").

## 2. Name and wordmark

| Thing    | Write it                            | Never                                            |
| -------- | ----------------------------------- | ------------------------------------------------ |
| The name | **decodeLLMs**                      | DecodeLLMs, Decode LLMs, decodeLLMS, decode-llms |
| Tagline  | **LLMs from scratch**               | a full stop after it, title case, an exclamation |
| In a URL | `decodellms` (package name, domain) | anywhere a person reads it as a name             |

- The name keeps its small "d" at the start of a sentence. If that looks wrong, rewrite the sentence so it does not start with the name.
- Name and tagline together read "decodeLLMs, LLMs from scratch" (as in `package.json`). The tagline is never used alone as the product's name.
- Lessons do not mention the name. The reader is already here.

**The wordmark** is live text. Copy the link from `index.html` with its accessible name, “decodeLLMs, start page”. Keep the letters together without spaces between the spans. The final “de” in “decode” shares a beat, matching the nine groups in the brand kit’s Wordmark animation.

- "decode" is Newsreader, weight 600, 19px (scaling with the viewport at 4.7vw on phones, with a 15px minimum), letter-spacing −0.01em, in `--ink`.
- "LLMs" is the same face in italic, weight 400, in `--ink2`.
- The yellow block after it is the blank from the running sentence, waiting for its word: 0.95em wide, 0.62em high, radius 3px, `--mark`. It is the only decoration the mark has, and it is yellow because the blank is the thing being looked at.
- Keep the wordmark on the left gutter. Give the Course and Papers links space on both sides on mobile. A short underline identifies the current section. Reserve progress marks for lesson pages.
- Do not redraw the mark, recolour it, put it in capitals, add an icon, or animate the block. There is no other lockup. The tab icon is `public/favicon.svg`.

## 3. Voice

We sound like a patient friend who knows the subject and respects the reader's time. Calm, exact, a little dry. Never a salesman, never a textbook.

### The rules

1. **Plain words first.** Say what happens in everyday words. Give the formal term once, in bold, after the idea, and then keep using the plain word.
2. **Short sentences.** One idea each. If a sentence needs a semicolon, it is two sentences.
3. **Talk to "you". The model is "it", the course is "we"** (sparingly).
4. **No hype.** Nothing is revolutionary, powerful, magical or mind-blowing. Describe what the thing does and let the reader be impressed by themselves.
5. **No em dashes, no emoji, no exclamation marks.** Use a full stop, a comma or a colon.
6. **Sentence case** for every heading, label and button. No all-caps labels.
7. **British spelling**: maths, colour, summarise, normalisation.
8. **Numbers are exact and honest.** "49%", not "about half the time" when the model says 49%. Numbers about our own model come from the model (section 5, "Numbers").
9. **Analogies are picked once and kept.** The highlighter with a fixed amount of ink is attention, everywhere. Do not introduce a second picture for the same thing.
10. **Admit limits plainly.** "The figures are illustrations, but the ideas are the ones you have already used."

### Do and don't

The "do" lines are from the course. The "don't" lines were written for this guide to show the failure.

| Do                                                                                                                                       | Don't                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| "A model cannot read letters. It can only do arithmetic. So step one is to cut text into pieces called **tokens**."                      | "Tokenization is the process by which a tokenizer maps strings to sequences of integer IDs." |
| "You can picture attention as a highlighter with a fixed amount of ink."                                                                 | "Attention is a powerful mechanism that revolutionised natural language processing."         |
| "That loop is all there is to it."                                                                                                       | "And that's the magic behind ChatGPT!"                                                       |
| "Nobody explained grammar, or what a cat is, or that the animal matters. Each of those turned up because it helped guess the next word." | "The model develops emergent linguistic representations via self-supervised learning."       |
| "Our model has a single block. Real models run the vectors through the same kind of block again and again."                              | "Unlike our toy, real models are vastly more sophisticated."                                 |
| "Pushed too hard, a model stops being helpful and starts gaming the scorer. The leash keeps it honest."                                  | "RLHF without KL regularisation leads to reward hacking — a well-known failure mode."        |
| Figure instruction: "Tap a token to pull its row from the table"                                                                         | "Embedding lookup visualisation"                                                             |
| What just happened: "Keep the likeliest words until they add up to **90%**: **7** words here. The dice roll among these only."           | "The nucleus has been updated."                                                              |
| Check question: "You want the same dependable answer every time. Which setting helps?"                                                   | "Which of the following is NOT a property of temperature scaling?"                           |

### Our words

Use the left column. The middle column appears once per lesson at most, in bold, after the idea. Do not invent a second plain word for something that already has one.

| We say                     | Formal term (bold, once)           | First met in        |
| -------------------------- | ---------------------------------- | ------------------- |
| chance                     | probability                        | One guess           |
| piece, token               | token                              | Tokens              |
| dictionary                 | vocabulary (V)                     | Tokens              |
| list of numbers            | vector                             | Vectors             |
| table                      | matrix; embedding matrix           | Vectors             |
| position stamp             | positional embedding               | Vectors             |
| look back                  | attention                          | Attention           |
| highlighter                | head                               | Attention           |
| question, label, hand-over | query, key, value                  | Attention           |
| share                      | attention weight                   | Attention           |
| blend                      | attention output                   | Attention           |
| thinking layer, switches   | MLP, hidden units                  | The whole trip      |
| numbers (of the model)     | parameters, weights                | The whole trip      |
| score                      | logit                              | The whole trip      |
| roll the dice              | sample                             | Choosing a word     |
| the miss                   | loss                               | Learning            |
| slope                      | gradient                           | Learning            |
| nudge                      | gradient step, update              | Learning            |
| step size                  | learning rate                      | Learning            |
| library                    | training set, corpus               | Pretraining         |
| plug-in, strips            | LoRA adapter, low-rank matrices    | Fine-tuning         |
| scorer                     | reward model                       | Preferences         |
| leash                      | KL penalty                         | Preferences         |
| working                    | chain of thought, reasoning tokens | Reasoning           |
| patch                      | image patch                        | Images              |
| copy, near-copy            | duplicate, near-duplicate          | Clean data          |
| fingerprint                | MinHash signature                  | Clean data          |
| ease in                    | warm-up                            | Steady training     |
| limit                      | gradient clipping                  | Steady training     |
| slope size                 | gradient norm                      | Steady training     |
| pass                       | epoch                              | Steady training     |
| seen and unseen stories    | training set and held-out set      | Watching a run      |
| written examples           | synthetic data                     | Making examples     |
| checker                    | verifier                           | Making examples     |
| pair                       | preference pair                    | Learning from pairs |
| exam                       | benchmark                          | Exams               |
| leak                       | contamination                      | Exams               |
| judge                      | judge model, evaluator             | Judges              |
| rating                     | Elo rating                         | Judges              |
| marks (on a ruler)         | quantisation levels                | Shrinking           |
| bits                       | bit width, precision               | Shrinking           |
| change list                | task vector                        | Merging             |
| clash                      | sign conflict                      | Merging             |
| direction                  | feature direction                  | Looking inside      |
| try                        | sample, rollout                    | Thinking longer     |

On the Idea path of a paper, in text and in figure labels, these words are banned: lane, tray, row (for a list of numbers), clue, track, guard, ribbon, projection, class row, odds units, growth table, drift, preset, factor, radius, signal, moment, retention. They were invented for one page or are never explained. Use the words in the table, or say what the thing does.

### Small pieces of text

| Piece                   | Rule                                                                                 | Example from the course                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `title`                 | 1 to 3 words, a noun                                                                 | "Choosing a word"                                                                                |
| `subtitle`              | one line, says what you will do or see                                               | "Temperature and the dice"                                                                       |
| `heading` (the h1)      | a full phrase, often with a verb                                                     | "Rolling the dice, carefully"                                                                    |
| section `heading`       | a question the reader has, or a plain statement                                      | "How does it decide where to look?"                                                              |
| `takeaway`              | one or two sentences, 160 characters at most (the longest today is 158), no new idea | "The model proposes, a sampling rule chooses. ..."                                               |
| `hint` on a deeper link | lower case, no full stop, 40 characters at most                                      | "divide before the softmax"                                                                      |
| check `why`             | one or two sentences that explain, not "Correct!"                                    | "A low temperature makes the favourite word win almost every roll, so the output barely varies." |
| wrong options           | believable, short, never a joke                                                      | "A bigger dictionary"                                                                            |

## 4. The running example

**"The cat sat on the \_\_\_"** is the course. Every lesson starts from it, and every new idea is shown on it first.

- The model's world is 43 tokens: animals and people (cat, kitten, dog, puppy, bird, boy, girl), places (mat, rug, sofa, bed, floor, chair, box, roof, grass, table), actions, three foods, six describing words, and a ship set for fine-tuning (parrot, captain, sailor, deck, mast, hammock, ship). The list is `vocab` in `src/model/engine.ts`. A sentence in a figure may only use these words.
- The facts the reader comes to know by heart: after "the cat sat on the", **mat gets 49%**, then sofa. Swap the animal and the answer changes (dog: rug). After "the cat sat on the mat" comes a full stop.
- The swaps the reader is used to: who (cat, dog, bird, boy) and what they do (sat, slept, ate). `SUBJ`, `VERB` and `words()` in `src/visuals/shared.ts` give you these.
- From "Becoming an assistant" on, the model is too small to show the idea itself. Those lessons say so once and switch to illustrations. They still tie back to the cat: "just as 'the' looked back at 'cat'".
- A new example is allowed only when the cat sentence cannot show the idea (a chat, a picture). Keep it as small and as domestic as the cat.

## 5. A lesson, and how it becomes screens

A lesson is one folder: `content/lessons/<id>/lesson.yaml` (words) and `visuals.ts` (figures), with `figures.css` for the figures' styles and, when its figures compute or train something, `recipe.ts`. The fields are described in `docs/content-guide.md`. This section is about shape and length.

### The order never changes

| #   | Screen           | Comes from                  | What it does                                                      |
| --- | ---------------- | --------------------------- | ----------------------------------------------------------------- |
| 1   | Opening          | `heading`, `lead`, `focus`  | the promise of the lesson, and where it sits in the pipeline      |
| 2…n | Body steps       | `body`                      | words, then something to touch, a few times                       |
| n+1 | "In one line"    | `takeaway`, links to `more` | the whole lesson in a sentence, and the way to the optional steps |
| opt | Optional steps   | `more`                      | maths and real-model facts, off the main path                     |
| end | "Check yourself" | `check`                     | one question that marks the lesson done                           |

A good lesson has 2 to 4 figures on the main path and one in its level 3 section. If it needs more, it is two lessons.

**A page has at most 24 steps in all**, main and deeper together: that is what the pager can mark in one row on a 390px phone. `npm run content:check` refuses more. (A paper page may have 28.)

### How the build cuts the body (`src/content/steps.ts`)

- A `heading` starts a new screen. A `visual` ends one: it belongs to the text just above it.
- On a narrow phone, Continue moves from the words to the figure. At 770 × 400px of usable stage space, lesson introductions and compact figures sit beside the text. Allow 45% of the columns for introductory text and five twelfths for other explanations. A small introductory pane shows one frame at a time. At 960 × 600px all figures can share the stage except those marked `wide: true`, which always take the whole stage.
- Text is counted, and a screen closes when the next block would take it over the budget.

| Block      | Counts as                                        |
| ---------- | ------------------------------------------------ |
| `text`     | its length in characters, as written in the YAML |
| `list`     | each item's length plus 40                       |
| `formula`  | 150 for each line                                |
| `html`     | 400                                              |
| **Budget** | **620 for one screen**                           |

- A paragraph is never split. Keep each one under 600 characters. `npm run content:check` refuses one over 900.
- The cut is mechanical, so check it. A formula can be separated from the sentence that introduces it if the two together cross 620. When that happens, shorten the text or put a `heading` where you want the screen to start. Aim for one idea per screen: a few sentences and at most two formula lines.
- Design each step to fit the viewports in `playwright.config.ts`. Keep labels legible and all controls reachable. On shorter screens, let the active pane scroll vertically between the header and pager. Keep the home introduction and model together in one scroll area. See the [mobile layout checks](mobile-testing.md) and [reader guide](mobile-reader.md).

### Numbers

- Numbers about our model that have a variable are never typed: `{{params}}`, `{{vocab}}`, `{{sentences}}`, `{{context}}`, `{{lessons}}`, `{{parts}}`.
- Any other number about our model that the prose quotes ("mat 49%", "a score of 3.63") must be pinned by a unit test in `tests/unit/`, so retraining cannot make the text false without a test failing.
- Lesson numbers are not typed either. Link by name: `[Learning](#learn)`, not "lesson 7".
- A fact about a real model or paper is written only after you have opened the paper or model card yourself. If you cannot check it, leave it out and say so in your report.

## 6. Three depths: Idea, Closer, In full

The reader chooses how far Continue walks, with a button in the pager. The choice is kept for every lesson and paper.

| Level | Name on screen | What Continue walks                                 | Comes from                       |
| ----- | -------------- | --------------------------------------------------- | -------------------------------- |
| 1     | **Idea**       | opening, body, "In one line", the check question    | `body`                           |
| 2     | **Closer**     | level 1, plus every `more` section without the flag | `more`                           |
| 3     | **In full**    | everything                                          | the `more` with `advanced: true` |

The build decides a step's level from this structure, never from a title. Idea is the default, and it is complete by itself: a reader who never touches the control misses nothing they need for the next lesson. The six parts of a paper are always level 1.

Deeper sections are also reached from the "In one line" screen under "Go deeper, if you like:", at every level. Every deeper step is labelled with its level at the top: "Closer · The maths, gently", "In full · The maths, in full".

| Level | Section title            | What is in it                                                                                                                                     | Flag             |
| ----- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 2     | **The maths, gently**    | the idea as one or two formulas, with every symbol said in words                                                                                  |                  |
| 2     | **A closer look**        | used in place of the gentle maths when the idea is a procedure or a format with no formula worth showing                                          |                  |
| 3     | **The maths, in full**   | the formulas exactly as `src/model/engine.ts` or the lesson's `recipe.ts` computes them, a worked example with our numbers, and one figure        | `advanced: true` |
| 3     | **The details, in full** | a published method our model cannot run. Every statement is checked against its source. Any arithmetic is computed live and tagged `'Real maths'` | `advanced: true` |
| 2     | **In real LLMs**         | how the same idea looks in published models, methods and tools, with checked facts. Product and tool names live only here                         |                  |

Rules:

- **Order**: the level 2 explainer, the level 3 section, In real LLMs. **At most three** `more` sections on a lesson and at most one of them `advanced`; `npm run content:check` enforces both.
- Titles are fixed, so the links read the same in every lesson. A lesson may use another title for a single section that is none of these (as "Today's models" does with "What the recipe does not give you").
- **`advanced: true` keeps the shorter paths short.** At Idea and Closer, Continue walks past the advanced section. Its own link opens it at any level. Inside it, Continue goes through all of its screens, and Back from its first screen returns to "In one line".
- A level 3 section never repeats the level 2 explainer. It starts where that one stops.
- Levels 2 and 3 add, they never replace. Nothing on the main path may depend on them.
- Beginner words stay. "Chance", "score", "slope" and "nudge" are used in the level 3 section too, with the formal term in bold once.

### How an advanced section is built

Always in this order:

1. **Intuition**: one or two sentences that say, in words, what the formula is going to say.
2. **Formula**: one or two lines.
3. **Worked example**: the formula filled in with numbers from our own model, on the cat sentence.
4. **Figure**: the reader changes one thing in the formula and watches the numbers move.

A section is 3 to 8 screens. It may hold two or three such rounds, each under its own `heading`, but only one figure.

### The engine is the reference

Every formula in "The maths, in full" describes what `src/model/engine.ts` does, not what a textbook transformer does. Ours differs, and the text must not pretend otherwise:

| In our model                                                                          | So never write                                    |
| ------------------------------------------------------------------------------------- | ------------------------------------------------- |
| one block, two heads, each head a slice of 8 of the 16 numbers                        | per-head tables, "multi-head projection matrices" |
| no layer normalisation anywhere                                                       | LayerNorm in a formula                            |
| position stamps are a learned table added to the token's row                          | sines and cosines                                 |
| scores are divided by √8 (the size of a head)                                         | √16, √d<sub>model</sub>                           |
| a word only scores itself and earlier words                                           | "minus infinity" masks                            |
| the thinking layer uses max(0, ·) and is 32 wide                                      | GELU, "four times the width"                      |
| the output table U is separate from the input table E, and has an offset b            | tied embeddings                                   |
| the nudging rule is Adam (0.9, 0.999, 10⁻⁸), with weight decay as a separate multiply | plain gradient descent as "what we do"            |
| the plug-in sits on U only: scores += (x · A) · B, B starts at 0, no extra scale      | α / r                                             |

Each formula has a unit test, in `tests/unit/maths.test.ts` or in the lesson's own `tests/unit/lessons/<id>.test.ts`, that computes it by hand and compares it with the engine, and each worked number is pinned there. Shared formulas that figures draw live in `src/visuals/maths.ts`, so the page and the test use the same code. No formula, no test, no merge.

## 7. Maths: notation and typesetting

### How formulas are set

Formulas are written in a `formula` block: one line of text in the number font (Atkinson Hyperlegible Mono, weight 500, 14px, line height 1.65) on a `--panel` card with a 12px radius. Subscripts and superscripts are `<sub>` and `<sup>`. There is no maths library and no MathML.

Why: MathML was tried and measured. In Chromium a subscript inside a fraction came out at 7px against the 11px floor, and a long formula could not wrap and overflowed a 390px screen. The `formula` block wraps, passes the floor (a subscript is 11.7px), looks the same on every device because the font is ours, and reads like the model's own numbers.

### Rules

| Rule                                                                                                                   | Right                                                         | Wrong                            |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------- |
| **36 characters a line at most** (37 fit at 390px). Break a long formula into two named lines.                         | `p(T) = exp( z / T ) / total` then `total = Σ ...`            | one 60-character line            |
| **Two lines per block at most**; a third goes in the next screen                                                       |                                                               | a wall of six lines              |
| **One level of script only.** Never a subscript inside a superscript. Write `exp( )` when the power has a subscript.   | `exp( z<sub>c</sub> / T )`                                    | `e<sup>z<sub>c</sub>/T</sup>`    |
| Fractions are written on the line with `/` and brackets                                                                | `( a · b ) / (                                                | a                                | ×   | b   | )`  | stacked fractions built from HTML |
| A space inside brackets and around operators                                                                           | `softmax( scores / T )`                                       | `softmax(scores/T)`              |
| `·` multiplies lists and tables (dot product). `×` multiplies plain numbers.                                           | `x · W`, `0.9 × m`                                            | `*`, or `x × W` for a table      |
| The real minus sign `−`, not a hyphen. `≤`, `√`, `Σ`, `∝`, `←`, `∂`, `θ` typed as characters.                          | `p − y`                                                       | `p - y`, `<=`                    |
| `ln` for the logarithm (always the natural one). `exp( )` or e<sup>x</sup> for its opposite.                           | `−ln p`                                                       | `log`, `log_e`                   |
| A sum names its index as a subscript                                                                                   | `Σ<sub>s ≤ t</sub>`                                           | a bare `Σ`                       |
| Words are welcome inside a formula when they are clearer than a letter                                                 | `loss here = − Σ ...`, `shares of t = softmax( scores of t )` | inventing a Greek letter         |
| Every symbol is said in words in the sentence before or after its first use                                            | "where y is 1 for the right word"                             | a symbol that is never explained |
| `**bold**` inside a formula paints the yellow highlighter. Use it only for the one term the next sentence talks about. |                                                               | highlighting for decoration      |
| Do not use `*`, `_`, `==` or `{{` as maths: the text is Markdown and they mean something.                              | `×`, `<sub>`                                                  | `a*b`, `x_t`                     |

### Letters

Keep these meanings in every lesson. They match the names in the engine.

| Letter                                                     | Means                                                                                                                  |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| t, s                                                       | a place in the text: t is the reader, s a place it looks at                                                            |
| c, j                                                       | a word in the dictionary (c for the one we talk about)                                                                 |
| x<sub>t</sub>                                              | the vector of the word in place t                                                                                      |
| E, P                                                       | the token table and the position table                                                                                 |
| q, k, v                                                    | question, label, hand-over (query, key, value)                                                                         |
| W<sub>Q</sub>, W<sub>K</sub>, W<sub>V</sub>, W<sub>O</sub> | the four attention tables                                                                                              |
| W<sub>1</sub>, b<sub>1</sub>, W<sub>2</sub>, b<sub>2</sub> | the thinking layer                                                                                                     |
| U, b                                                       | the output table and its offsets                                                                                       |
| z                                                          | scores (logits)                                                                                                        |
| p                                                          | chances from the model; P and Q when two sets are compared                                                             |
| y                                                          | the right answer: 1 for the right word, 0 for the others                                                               |
| L                                                          | loss                                                                                                                   |
| g, w                                                       | a slope, and the number it belongs to                                                                                  |
| T                                                          | temperature                                                                                                            |
| H                                                          | entropy                                                                                                                |
| N, D                                                       | parameters and training tokens (lesson "Scale" only)                                                                   |
| A, B, r                                                    | the two strips of a plug-in and its rank (lesson "Fine-tuning" only)                                                   |
| R, J, b                                                    | reward, average reward, baseline (lesson "Reasoning" only)                                                             |
| β                                                          | strength of the leash (lessons "Preferences" and "Learning from pairs")                                                |
| σ                                                          | the chance that a pair is in the right order (lesson "Learning from pairs" only)                                       |
| ε                                                          | how far a try's chance may move in one round, as a share (lesson "Reasoning" only)                                     |
| s, L                                                       | the gap between two marks, and the number of marks each side of zero (lessons "Shrinking" and "Careful rounding" only) |
| ŵ                                                          | a number after rounding (lessons "Shrinking" and "Careful rounding")                                                   |
| τ                                                          | a change list: specialist minus base (lesson "Merging" only)                                                           |
| ω                                                          | the angle between two models (lesson "Merging" only)                                                                   |
| u                                                          | a direction of length 1 (lesson "Looking inside" only)                                                                 |
| n                                                          | how many tries (lessons "Thinking longer" and "Making examples")                                                       |
| J                                                          | overlap of two sets, in "Clean data" only; elsewhere J stays average reward                                            |
| K                                                          | how fast a rating moves (lesson "Judges" only)                                                                         |

Lower case is a number or a list. Upper case is a table, or a total. Vectors are rows and tables multiply from the right (`x · W`), because that is how the engine does it.

### Maths inside sentences

- A formula with an equals sign goes in a `formula` block. A single symbol or a small sum can stay in the sentence: "0.492 − 1 = −0.508".
- `<sub>` and `<sup>` work in `text`. Keep them to one level there too.
- Round worked numbers to two or three figures and round them the way the test does (`toFixed`).
- In a figure, a subscript needs a parent of at least 13.5px to stay above the 11px floor.
- Angles in degrees, chances in percent, losses as plain numbers with two or three decimals.

## 8. Figures

A figure answers one question the reader already has, lets them change one thing, and shows the result at once. One figure, one idea. Read `DESIGN.md`, "Figures", then this.

### Anatomy (`UI.fig` in `src/ui/parts.ts`)

```
┌──────────────────────────────────────────────┐
│ Turn the temperature, then roll   ● Real model│  header: instruction + honesty label
│                                              │
│ [ body: the thing you change ]               │  f.body   controls
│ [ side: what it changes ]                    │  f.side   result
│ ┌──────────────────────────────────────────┐ │
│ │ What just happened, in one sentence.     │ │  f.say()
│ └──────────────────────────────────────────┘ │
└──────────────────────────────────────────────┘
```

| Part                         | Rule                                                                                                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Instruction (`do`)           | Starts with a verb and says what to do, in about 60 characters. "Tap a token to pull its row from the table"                                                                                                          |
| Honesty label (`tag`)        | See the table below. Never left out.                                                                                                                                                                                  |
| Body (`f.body`)              | Controls first. At most two kinds of control. The running sentence as token tiles when the figure is about it.                                                                                                        |
| Side (`f.side`)              | The result: bars, a chart, vector strips, stat tiles. Beside the body on a landscape pane, under it otherwise.                                                                                                        |
| What just happened (`f.say`) | One or two sentences, **220 characters at most**, with the actual numbers in bold. Updated on every change. Says what changed and why it matters, not what the control is. This is a writing rule; no test counts it. |

### Honesty labels

| `tag`                               | Shown as         | Use when                                                                                                        |
| ----------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------- |
| `'real'`                            | ● Real model     | **every** number on the figure is computed from the engine: the shipped model, a copy you train, or its library |
| `'sketch'`                          | ◌ Illustration   | the scene is invented to show an idea                                                                           |
| `'Real maths'`                      | ◌ Real maths     | the formula is computed live, on inputs that are invented or chosen by the reader                               |
| `'Published sizes'`, `'Real sizes'` | ◌ as written     | numbers copied from papers or model cards, or counted from our model's shapes                                   |
| `'Measured curve'`                  | ◌ Measured curve | a curve fitted to published experiments                                                                         |

A new specific label is fine if none fits; keep it to two or three words ("The whole journey" is the longest in use). If one number on a "Real model" figure is typed by hand, the label is wrong.

### Controls (`src/ui/parts.ts`)

| Control                        | Use for                                                      | Height                   |
| ------------------------------ | ------------------------------------------------------------ | ------------------------ |
| `UI.toks` with `on`            | tapping a word in the sentence                               | about 34px tile          |
| `UI.chips`                     | picking one of up to 7 named things                          | 40px                     |
| `UI.seg`                       | switching between 2 to 4 modes                               | 36px inside a 44px frame |
| `UI.slider`                    | one number on a range, with captions at both ends            | 30px track, 24px thumb   |
| `UI.btn` (`go`, `ghost`, `sm`) | an action: train, roll, reset. One `go` button per figure.   | 44px, `sm` 40px          |
| `UI.panels`                    | two or three views of one result, behind tabs on small panes |                          |

Results: `UI.bars` (chances, with numbers), `UI.vec` and `UI.vrow` (a vector as a strip), `UI.chart` (a small line chart), `.stat` tiles (three numbers), `.pad` (a cream card), `.note` (a quiet line).

Controls are real `<button>` and `<input>` elements with a text label or an `aria-label`. Nothing is told by colour alone: bars carry numbers, up and down carry a plus or minus sign, right and wrong carry words or a mark.

### Fitting every screen

A figure gets the whole stage on a phone. It must fit, before and after every control is used, at every size in `playwright.config.ts`:

| Project             | Viewport   | Room for a figure (stage inside its padding) |
| ------------------- | ---------- | -------------------------------------------- |
| phone               | 390 × 844  | 354 × 706                                    |
| phone-safari        | 390 × 664  | **354 × 526** the tall, narrow limit         |
| duo-folded          | 466 × 678  | 430 × 540                                    |
| duo-folded-sideways | 678 × 466  | **622 × 358** the short, wide limit          |
| duo-open            | 626 × 890  | 570 × 752                                    |
| duo-open-sideways   | 890 × 626  | 834 × 488                                    |
| unfolded            | 760 × 640  | 704 × 502                                    |
| laptop              | 1280 × 800 | beside the text: about 7/12 of 1120          |

- The tray has 12px padding and a header of about 30 to 50px. On the tall limit that leaves about **330 × 440** for body, side and sentence. On the short limit the tray turns landscape (two columns: body and sentence on the left, side on the right) and each column is about **290 × 290**.
- The tray turns landscape when its pane is at least 600px wide and at most 560px high, or at least 900px wide. Column widths can be set with `cols`. `say: 'right'` puts the sentence under the side instead.
- Make it fit by layout, by showing one panel at a time (`UI.panels`), or by saying less. Never by scaling, by hiding parts, or by text under 11px (9px rendered height inside an SVG). The test checks all three.
- Do not assume a phone is tall. Rules for short screens use `max-height` or the `pane` container, never a device name. Side gutters come from `--gut`.
- Budget, tall limit: a slider is about 80px with captions under it (55px without), a row of chips 40px, a bar row 24px, a chart 150 to 170px, a row of three stat tiles 60 to 75px, a four-line sentence about 100px. Add them up before you build.

### Code rules

- A visual is `(host, ctx) => void`, builds its DOM inside `host`, and works when called once.
- Import only from `@/ui`, `@/visuals/*`, `@/model/engine` and files in the lesson's own folder.
- Names are kebab-case, unique in the course, start with the lesson's short name, and sit at two-space indent inside `defineVisuals({ ... })`.
- Read the shipped model with `model()`. To train, `model().clone()` or `new LM.Model(seed)`; never change the shared one.
- Long work (training, animation) runs in `UI.loop(host, fn)` so it stops when the reader leaves. Changes glide with `UI.tween(host, ms, draw)`.
- Figure-specific CSS goes in the lesson's own `figures.css`, imported by its `visuals.ts` (`import './figures.css';`), every rule scoped by `[data-fig='name']`. The older rules in `src/styles/lessons-a.css` to `lessons-d.css` stay where they are. No colours in TypeScript except token variables in SVG attributes (`fill: 'var(--mark)'`).
- A lesson's own maths and training recipes go in its `recipe.ts`: no DOM, importing only `@/model/engine` and `@/visuals/*`. The figures and `tests/unit/lessons/<id>.test.ts` both import it, so the page and the test run the same code. Seed, nudges, rate, batch and data are constants there.

### More rules for a figure

- **Do first, then be told.** Where a figure asks the reader to predict or choose, the answer is not on screen until they have acted.
- **The dictionary and the shipped numbers are frozen.** `vocab`, `library()`, `shipLibrary()` and `src/model/weights.ts` do not change. Every figure uses the same 43 words.
- **A method our model does not run is never drawn as if it did.** Label it `'sketch'`, `'Real maths'` or with a specific label.
- **A toy result is reported as it is.** Where our small model does not show what a paper reports, the figure shows our number and the text says what the paper found and why a model this small differs.
- **Training on the page is short.** At most 700 nudges of batch 24, about a second. It runs in `UI.loop`, shows a state on its button, and with reduced motion jumps to the finished result. No timers.

## 9. Colour

Every colour is written once in `src/styles/tokens.css` as `light-dark(day, evening)`. Use the variable. A hex value anywhere else is a bug.

### Surfaces and ink

| Token      | Light                   | Dark                      | Means                                       |
| ---------- | ----------------------- | ------------------------- | ------------------------------------------- |
| `--paper`  | `#f5f2ec`               | `#16161d`                 | the page: warm oat, never white             |
| `--panel`  | `#ece9f4`               | `#242331`                 | a tray: anything on lilac can be touched    |
| `--card`   | `#fffdf9`               | `#33324a`                 | a card on a tray or on the page: a result   |
| `--ink`    | `#2c2a3c`               | `#f2eff8`                 | text                                        |
| `--ink2`   | `#565268`               | `#cfcadd`                 | secondary text                              |
| `--ink3`   | `#6c6780`               | `#b0abc2`                 | quiet labels, on paper, panel and card only |
| `--line`   | `rgb(44 42 60 / 0.15)`  | `rgb(255 255 255 / 0.24)` | borders, tracks                             |
| `--line2`  | `rgb(44 42 60 / 0.08)`  | `rgb(255 255 255 / 0.13)` | hairlines                                   |
| `--shadow` | `rgb(90 74 174 / 0.35)` | `rgb(0 0 0 / 0.5)`        | the tint of shadows                         |

### The highlighter and lilac

| Token         | Light                    | Dark                      | Means                                                 |
| ------------- | ------------------------ | ------------------------- | ----------------------------------------------------- |
| `--mark`      | `#f7dc86`                | `#f0d687`                 | **being looked at or chosen. Nothing else, ever.**    |
| `--on-mark`   | `#2c2a3c`                | `#1f1d30`                 | text on `--mark` and on any pastel                    |
| `--mark-soft` | `rgb(247 220 134 / 0.4)` | `rgb(240 214 135 / 0.14)` | a tinted selected area that holds text                |
| `--lav`       | `#dfd9f4`                | `#474170`                 | soft control fill, the question panel                 |
| `--fill`      | `#ab9de6`                | `#9d8fe8`                 | bars and filled marks, progress                       |
| `--deep`      | `#5a4aae`                | `#c3b7fb`                 | links, focus rings, chart lines                       |
| `--good`      | `#2f8a5c`                | `#8ed6a8`                 | right, better, up. Always with a word, sign or mark.  |
| `--bad`       | `#c9506b`                | `#f393a7`                 | wrong, worse, down. Always with a word, sign or mark. |

Yellow is used for: the blank, the selected token or chip, the winning bar, the current step and lesson, the main button of a screen, a highlighted term. If you want yellow for anything else, you want a different colour.

### Teaching colours (inside figures only)

| Word role | Token     | Light     | Dark      |     | Vector kind       | Token   | Light     | Dark      |
| --------- | --------- | --------- | --------- | --- | ----------------- | ------- | --------- | --------- |
| who       | `--who`   | `#f0a58a` | `#f3ab93` |     | meaning           | `--x`   | `#86c995` | `#97d4a3` |
| where     | `--where` | `#7ec8b8` | `#7fcfc3` |     | position          | `--pos` | `#efbd6c` | `#f1c886` |
| does      | `--does`  | `#a99be8` | `#b7a9f4` |     | question (query)  | `--q`   | `#88a8ee` | `#a0b7f6` |
| food      | `--food`  | `#e89abf` | `#eea5c8` |     | label (key)       | `--k`   | `#f0a58a` | `#f3ab93` |
| how       | `--how`   | `#a5cf8b` | `#a6d8a0` |     | hand-over (value) | `--v`   | `#6cc3b6` | `#7fcfc3` |
| glue      | `--glue`  | `#c9c4d2` | `#8d88a0` |     | blend             | `--z`   | `#b29df0` | `#bfadf7` |

These stay the same from lesson to lesson. A question list is blue in every figure that shows one. Do not reuse a teaching colour for a new meaning, and do not add a new one without adding it to `tokens.css` and this table.

### Four rules for readable text (`tests/e2e/contrast.spec.ts` measures them)

1. Text is never dimmed with `opacity`. A quieter state is `--ink2` or `--ink3` and a dashed or outlined shape.
2. `--ink3` only on paper, panel and card. On `--lav`, on token tiles and on yellow tints use `--ink2` or `--ink`.
3. Text on solid `--mark` is `--on-mark`. Text never sits on a partly transparent yellow, except `--mark-soft`.
4. Text on a teaching pastel is `--on-mark`.

Contrast is at least **4.5 to 1**, or **3 to 1** for text of 24px and more (or 18.66px and bold). Checked on the phone and laptop sizes, light and dark, before and after controls are used.

## 10. Type

Three families, all self-hosted (`@fontsource-variable/*`), set in `tokens.css`.

| Variable    | Family                              | Used for                                                       |
| ----------- | ----------------------------------- | -------------------------------------------------------------- |
| `--display` | Newsreader Variable, weight 500     | headlines, the takeaway, the check question, big numbers       |
| `--body`    | Atkinson Hyperlegible Next Variable | everything you read and every control                          |
| `--mono`    | Atkinson Hyperlegible Mono Variable | anything the model sees or produces: tokens, numbers, formulas |

| Element                                | Size / line height                                               | Weight    | Family         |
| -------------------------------------- | ---------------------------------------------------------------- | --------- | -------------- |
| Lesson headline (h1)                   | clamp(30px, 7.5cqi, 48px) / 1.02, tracking −0.025em              | 500       | display        |
| Section heading (h2)                   | clamp(24px, 5.5cqi, 32px) / 1.12, tracking −0.015em              | 500       | display        |
| Lead                                   | 19px / 1.5, `--ink2`                                             | 400       | body           |
| Body text in a step                    | 17px / 1.55 (18px from 900px wide)                               | 400       | body           |
| Takeaway                               | clamp(22px, 4.6cqi, 28px) / 1.28                                 | 500       | display        |
| Check question                         | clamp(19px, 4.6cqi, 24px) / 1.22                                 | 500       | display        |
| Answer options, buttons                | 15.5px                                                           | 400, 700  | body           |
| Formula                                | 14px / 1.65                                                      | 500       | mono           |
| Inline code                            | 0.9em on `--panel`, radius 6px                                   | 500       | mono           |
| Figure instruction                     | 15.5px / 1.25                                                    | 700       | body           |
| What just happened                     | 14.5px / 1.42                                                    | 400       | body           |
| Token tiles                            | clamp(15px, 4cqi, 17px); the line under a tile max(11px, 0.68em) | 600       | mono           |
| Chips, segmented control, slider label | 14.5px                                                           | 600       | mono / body    |
| Bars                                   | 13.5px                                                           | 500       | mono           |
| Notes, hints, small labels             | 13 to 13.5px / 1.3                                               | 400, 600  | body           |
| Stat tile number / caption             | 20px / 12.5px                                                    | 500 / 400 | display / body |
| Chart labels (SVG)                     | 11px; emphasised 12px                                            | 500, 600  | mono           |
| "Optional · title", "In one line"      | 13.5px, 14px, `--ink2`                                           | 600       | body           |
| **Floor**                              | **11px** for any text; 9px rendered height in SVG                |           |                |

On a short stage (at most 420px high) type steps down: body 16px / 1.5, h1 28px, h2 22px, lead 16px.

- Bold is 700 and is for the new term and the number that matters. Italic is for stress and for a word talked about as a word (_cat_).
- Numbers that change in place use `font-variant-numeric: tabular-nums`.
- No all-caps, no letter-spaced labels, no underlines except links.

## 11. Space, shape and touch

| Thing                                | Value                                                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Page gutter `--gut`                  | 18px, 28px from 560px wide, never less than the camera inset                                          |
| Top bar `--bar` / pager              | 54px / 60px; 44px / 48px when the window is at most 500px high                                        |
| Stage padding                        | 12px; 8px when the window is at most 500px high                                                       |
| Text column                          | 640px at most; a step is 1120px at most                                                               |
| Gap between blocks of text           | 14px (10px on a short stage)                                                                          |
| Tray padding / gap between its parts | 12px / 10px                                                                                           |
| Card (`.pad`) padding                | 10px                                                                                                  |
| Gap in rows, stacks and columns      | 8px                                                                                                   |
| Tray radius `--r`                    | 20px                                                                                                  |
| Card radius `--r-sm`                 | 12px (cards, formula, "what just happened")                                                           |
| Token tile radius                    | 10px, with a 2.5px painted lower edge in its role colour                                              |
| Buttons, chips, segmented control    | fully round (999px)                                                                                   |
| Question panel / answer option       | 24px / 14px                                                                                           |
| Shadows                              | `--rest` on trays and cards, `--lift` on things above the page. Short, lilac-tinted, with a hairline. |

Nothing has a sharp corner. Things rest on the table; they do not float.

**Touch targets**

| Control                        | Size                                                          |
| ------------------------------ | ------------------------------------------------------------- |
| Continue, Back, buttons        | 44px high (40px on a short window; `sm` 40px)                 |
| Deeper links                   | 48px high at least                                            |
| Answer options                 | 44px high at least                                            |
| Chips                          | 40px high                                                     |
| Top-bar buttons                | 38px                                                          |
| Segmented control buttons      | 36px high                                                     |
| Slider                         | 30px high touch area, 24px thumb                              |
| **Floor enforced by the test** | **27.5px high and 23.5px wide** for any button, link or input |

New controls aim for 40px or more. The floor exists for dense, secondary things such as dictionary keys (28px).

## 12. Motion

Lesson motion follows something the reader did and shows that change. Nothing loops for attention.

The start page plays the brand kit’s **Wordmark** sequence once when the page is ready, after the depth choice on a first visit. On other pages the link responds to hover or keyboard focus. The whole name is legible from the first frame. Each group dips 0.22em over 50ms and rises for 520ms. The 1em letter boxes sit in a 1.5em line so the dip fits inside the link. Groups start 62ms apart. All letters settle after 1.066s and stay in place through the rest of the 2.4s sequence. The yellow blank, link and surrounding controls stay fixed. With reduced motion the wordmark stays still.

| What moves                               | How                                                  | Time         |
| ---------------------------------------- | ---------------------------------------------------- | ------------ |
| The next step                            | slides 14px in from the side you are going to, fades | 240ms        |
| A bar                                    | glides to its new length; its number counts          | 500ms; 300ms |
| A value changed by `UI.tween`            | ease-out cubic                                       | 200 to 600ms |
| A new token                              | drops in                                             | 400ms        |
| "What just happened", when it changes    | a yellow inner ring that fades                       | 600ms        |
| The thing that just changed (`UI.pulse`) | a soft yellow ring                                   | 500ms        |
| Right answer / wrong answer              | tick draws, slight pop / short shake                 | 300ms        |
| Lesson list, popovers                    | rise 10px and fade                                   | 280ms        |

- Easing is `--ease`: `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Lesson animations longer than 600ms are stepped by the reader or have a Pause. Training runs in `UI.loop`, a few nudges per frame, and the button shows its state.
- Two allowed exceptions: the first-use hint on a fresh figure (a 3px lift, three times, then never again) and the blinking cursor in a story being written.
- **Reduced motion**: `base.css` switches off every animation and transition, and `UI.tween` jumps straight to the end state. A figure must be correct and complete without motion. Never use a timer or `requestAnimationFrame` directly; use `UI.loop` and `UI.tween`, which also stop when the reader leaves the screen.
- Do not animate layout (height, width of a tray). Animate what is inside.

## 13. Accessibility

- **Contrast** 4.5 to 1 (3 to 1 for large text), both themes, measured.
- **Keyboard**: every control is reachable and usable. Focus rings are 2.5px `--deep` with a 2px offset; never remove them. Right arrow and Page Down continue, left arrow and Page Up go back.
- **Screen readers**: the "what just happened" line is `aria-live="polite"`, so it must be a full sentence that makes sense alone. Groups of buttons have a label (`UI.chips(..., { label })`). An SVG has `role="img"` and an `aria-label` that says what it shows. A vector strip announces "a list of 16 numbers".
- **Not by colour alone**: numbers on bars, signs on changes, words on right and wrong, a dashed outline on anything switched off.
- **Text can grow**: steps do not rely on fixed heights; a pane that overflows with enlarged text scrolls as a safety net.
- **Without JavaScript** every page is one readable article: a lesson, or a paper. Text must make sense without its figure.
- **Touch**: see the sizes above. Swiping left and right moves between steps, so a figure must not need a horizontal drag. A slider is the one exception, and it is an `<input type="range">`.
- **Language**: a reader may be using a second language. Short sentences and common words are an accessibility feature.

## 14. Papers

A paper explainer is the second kind of page: one research paper, walked through in the course's voice, with figures to touch and a citation on every claim. It is one folder, `content/papers/<id>/`, at the address `/papers/<id>/`. Everything above applies to it, except where this section says otherwise. The fields are in `docs/content-guide.md`, "Papers".

### Six parts, always

Every paper has all six, in this order. The label is fixed and is shown above each screen of the part.

| Key        | Label on screen   | What goes in it                                                 |
| ---------- | ----------------- | --------------------------------------------------------------- |
| `question` | The question      | what the authors wanted to know, in the running example's terms |
| `obstacle` | Why it was hard   | what stood in the way before this paper                         |
| `idea`     | The idea          | the one idea, with a figure to touch                            |
| `works`    | See it work       | the idea running, on our own model wherever it can              |
| `found`    | What they found   | the results the paper reports                                   |
| `limits`   | What it left open | limits and open questions **that the paper itself states**      |

Then `takeaway`, optional `more` sections and one `check` question. No recap list and no quiz: those belong to lessons.

### The first screen, and the list

- **The first screen of a paper** names the six parts as links to the first screen of each part, and the lessons in `needs` as pills: "Easier after", then "Lesson N · Title". The numbers come from the course order and are never typed. In the pager, the marks are grouped by part.
- **The list of papers (`/papers/`) has two published cards per screen and up to six planned rows per screen.** Published cards carry their lesson pills. A planned row lists the year, name and lesson number. The page selector works with a keyboard and without JavaScript.
- **The year of a planned paper is the year of its first arXiv version**, checked at the address in its `url`.
- **Contents** opens a shared index on the current lesson track or the Papers tab. Course and Papers in the header link straight to the section landing pages. The tabs and close button stay visible when the list scrolls.
- A paper may add a `watch` action to open a main-path figure directly from its first screen. The Transformer paper previews its reader and writer before opening the translation demonstration.

### Every claim carries its source

- `sources:` maps a short name to the place in the paper (`where`) and exactly one of its own words (`quote`) or a plain-language paraphrase (`summary`). Both are capped at 320 characters.
- `[[name]]` after a claim becomes a small chip. Tapping it shows the place, whether the text is a quotation or a paraphrase, and a link to the paper.
- Chips go at the end of the paragraph, after the final full stop, at most two to a paragraph. A chip in the middle of a sentence reads as part of the prose.
- `[[ours]]` marks a number of our own model and shows nothing. That number is still pinned by a unit test, or comes from a `{{variable}}`.
- `npm run content:check` refuses a paragraph, heading or list item that has a digit and no marker. It cannot see a claim without a digit, so those are yours to source.
- Sources are written first, from the paper's text. The page is written from the sources.

### What a paper page says

- **Say what the paper says, not what happened later.** The one exception is a `more` section titled "What came after". It needs its own sources, each with a `url`.
- **When the paper disagrees with itself, cite the table** and say so in a comment at the top of the YAML.

### Figures in a paper

- The idea is shown as a storyboard: one large drawing of at most five beats, stepped with Back and Next and built with `story()` from `@/visuals/story`. Then "See it work" has one experiment with one control. Arithmetic traced one operation at a time, and play or replay controls, stay off the Idea path. The pattern is in the [paper authoring guide](paper-authoring.md#the-explanation-pattern).
- Give the opening walkthrough its own screen. Use up to **6 other figures on the main path, at most 2 in any one part**, plus up to 2 in each `more` section.
- Our own model wherever it can show the claim: `tag: 'real'`. The paper's scores are `'Published results'`, its sizes are `'Published sizes'`. A drawing is `'sketch'`, a formula computed live is `'Real maths'`.
- **Draw your own figures. Never copy the paper's**, neither its figures nor the look of its tables. A figure that shows the paper's numbers ends with a `.note` naming the table.
- A number from the paper is typed once, in a constant at the top of the file, with a comment naming the table or section.
- Names start with a short prefix for the paper (`aiayn-` for "Attention Is All You Need"), because names are unique across the whole site.
- **A paper's figure code and figure CSS live in its own folder**, imported by its `visuals.ts`. The same rule as a lesson's figures (section 8): no reader pays for a paper they did not open.

## 15. Templates

### A new lesson

Run `npm run new:lesson -- <id> --title "Title" --after <other-id>`, then shape the file like this.

```yaml
title: Short name # 1 to 3 words
subtitle: What you will do or see # one line
heading: A full phrase with a verb in it
lead: Two or three sentences. Start from "The cat sat on the ___" or from the lesson before. Put the
  one new term in **bold** after the idea it names.
focus: pipeline step # from this part's pipeline in course.yaml
body:
  - text: One or two sentences that set up the first thing to touch.
  - visual: short-first
  - heading: A question the reader now has
  - text: The answer in plain words, under 600 characters.
  - visual: short-second
  - text: What that showed, and how it leads on.
takeaway: The whole lesson in one or two sentences, with no new idea.
recap:
  text: The same in under 90 characters, for the recap page.
more:
  - title: The maths, gently
    hint: a few plain words
    body:
      - text: 'One idea, with every symbol said in words.'
      - formula: one line, 36 characters at most
  - title: In real LLMs
    hint: a few plain words
    body:
      - text: Checked facts about published models. Name the model and the year.
check:
  question: A question that tests the idea, not a word.
  options:
    - A believable wrong answer
    - The right answer
    - Another believable wrong answer
  answer: 2
  why: One or two sentences that explain it again in other words.
```

### A new "The maths, in full" section

Goes in `more:`, after "The maths, gently" and before "In real LLMs".

```yaml
- title: The maths, in full
  hint: what it settles, in a few words
  advanced: true
  body:
    # 1. intuition: say in words what the formula will say
    - text: 'Two or three sentences. Name each symbol as it appears: z<sub>c</sub> is the score of word c.'
    # 2. the formula, as the engine computes it: at most 2 lines, 36 characters each
    - formula: p<sub>c</sub> = exp( z<sub>c</sub> ) / Σ<sub>j</sub> exp( z<sub>j</sub> )
    # 3. a worked example on the cat sentence, with numbers pinned in tests/unit/lessons/<id>.test.ts
    - heading: A short statement of what the numbers show
    - text: 'For our sentence, mat scores 5.95 and sofa 5.11. ...'
    # 4. one figure: the reader changes one thing in the formula
    - visual: short-name
```

Then:

1. Add the formula as a function to `src/visuals/maths.ts` if a figure draws it.
2. Add a test to `tests/unit/lessons/<id>.test.ts` that works the formula out by hand and compares it with the engine, and pins every number the text quotes. (The older lessons' formulas are in `src/visuals/maths.ts` and `tests/unit/maths.test.ts`.)
3. Print the screens (`toSteps`) or open the lesson and check that no formula has been cut off from its sentence.

### A new paper

Run `npm run new:paper -- <id> --title "Title of the paper" --url <address> --year <yyyy>`, then shape the file like this.

```yaml
title: Title of the paper, as published
subtitle: One line in plain words on what it is about
heading: A full phrase with a verb in it
lead: Start with one thing the reader can try. Explain what this paper changed.
topic: Short title for the menu
watch: { label: Follow the example, visual: short-idea }
paper:
  authors: [As printed on the paper]
  year: 2017
  venue: NeurIPS 2017 # optional
  url: https://arxiv.org/abs/...
  version: The version you read, with its date
  checked: '2026-12-16' # the day every source was checked against the paper
needs: [context] # lessons that help first
sources:
  proposal:
    where: Section 1
    quote: The paper's own words, copied exactly.
question:
  - heading: A question the reader can picture
  - text: What the authors wanted to know, in plain words [[proposal]].
obstacle:
  - heading: What made it hard
  - text: What stood in the way before this paper.
idea:
  - heading: The one idea
  - text: The idea in plain words.
  - visual: short-idea
works:
  - heading: The idea, running
  - text: The idea on our own model, wherever it can show it.
found:
  - heading: What came out
  - text: The results the paper reports, each with its table or section.
limits:
  - heading: What is still open
  - text: Only what the paper itself states.
takeaway: The whole paper in one or two sentences, with no new idea.
more:
  - title: The maths, gently
    hint: try one small calculation
    body:
      - text: Ask the reader to predict what happens when one input changes.
      - visual: short-maths
      - text: Name the result and why it changed.
  - title: The maths, in full
    hint: match each number to the paper’s notation
    advanced: true
    body:
      - text: Give each symbol a job in the picture the reader just saw.
      - formula: Replace with the paper’s equation
      - text: Work through the same numbers one operation at a time, then try a boundary case.
check:
  question: A question that tests the idea, not a word.
  options:
    - A believable wrong answer
    - The right answer
    - Another believable wrong answer
  answer: 2
  why: One or two sentences that explain it again in other words.
```

### A new figure

Run `npm run new:visual -- <lesson-id> <name>`, then:

```ts
  'short-name': (host) => {
    const f = UI.fig(host, { do: 'Slide the temperature and watch the favourite', tag: 'real' });
    const M = model();
    const fw = M.forward(LM.context('the cat sat on the'));
    const z = fw.logits[fw.T - 1];
    const bars = UI.bars(f.side, { lw: '4.2em' });

    const draw = (T: number): void => {
      const p = LM.softmax(z, T);
      bars.set(UI.topItems(p, 5, 'mat'));
      f.say('At temperature <b>' + T.toFixed(1) + '</b> the model gives mat <b>' + pct(p[LM.id.mat]) + '</b>.');
    };

    const sl = UI.slider({ label: 'Temperature', min: 0.2, max: 2, step: 0.1, value: 1, fmt: (v) => v.toFixed(1), lo: 'cold', hi: 'hot', on: draw });
    UI.add(f.body, [UI.toks(['the', 'cat', 'sat', 'on', 'the'], { blank: '?' }), h('div.mt', sl.el)]);
    draw(1);
  },
```

Checklist for the figure: instruction starts with a verb; the label is honest; controls in `f.body`, result in `f.side`; `f.say` on every change with real numbers; no number typed that the engine can give; fits 354 × 526 and 622 × 358; works with reduced motion; every control has a name.

## 16. Before you publish

**Words**

- [ ] Starts from the cat sentence, or says why it cannot.
- [ ] Plain word first, formal term once in bold after the idea. Words from the table in section 3.
- [ ] No em dash, emoji, exclamation mark, hype word or all-caps label. Sentence case.
- [ ] Every paragraph under 600 characters; one idea per screen.
- [ ] No typed lesson numbers ("lesson 7"). Links by name.
- [ ] Numbers about our model come from `{{variables}}` or are pinned by a unit test.
- [ ] Every fact about a real model was read in its paper or model card today. Anything unchecked is left out and reported.
- [ ] Takeaway, check question, and a `why` that explains.

**Maths**

- [ ] "The maths, gently" can be read by someone who stopped maths at 15.
- [ ] "The maths, in full" has `advanced: true`, follows intuition, formula, worked example, figure, and describes the engine, not a textbook.
- [ ] Each formula line is 36 characters or fewer, one level of script, symbols named in words.
- [ ] Each formula and each worked number has a test, in the lesson's `tests/unit/lessons/<id>.test.ts` or in `tests/unit/maths.test.ts`.
- [ ] At most three "Go deeper" links, at most one of them `advanced: true`, and at most 24 steps on the page.
- [ ] Read at each of the three depths: Idea is complete by itself, Closer and In full only add.

**Figures**

- [ ] Verb-first instruction; honest label; a "what just happened" sentence of at most 220 characters with real numbers.
- [ ] Token colours only; yellow only for "looked at or chosen".
- [ ] Fits at 390 × 664 and 678 × 466, before and after every control is used, light and dark.
- [ ] Real buttons and inputs with names; nothing by colour alone; correct with reduced motion.
- [ ] No new dependency, no network call, no hard-coded colour.

**Checks**

- [ ] `npm run content:check` after any YAML change.
- [ ] `npm run check` (content, types, lint, unit tests) after any code or figure change.
- [ ] `npm run test:e2e` (every screen, eight sizes, both themes) after any figure, style or `src/` change.
- [ ] Read the lesson top to bottom at phone width in `npm run dev`, with your thumb.
- [ ] Say plainly in your report what you verified and what you did not.
