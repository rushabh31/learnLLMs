# How to teach a research paper in decodeLLMs

Start with something the reader can do. By the end they should be able to predict what changes when they alter one input, explain why it changed and point to the evidence in the paper.

Read [our voice and colours](brand.md), [the YAML reference](content-guide.md) and [figure depth](figure-depth.md). Inspect the actual paper reader before editing. The [Transformer example](../content/papers/attention-is-all-you-need/) shows how to combine a guided illustration, measurements from the browser model and published evidence.

## The explanation pattern

A beginner should finish a paper page able to say what the paper was for. So every paper is built around one sentence they could repeat to a friend (its **pay-off**), one large picture of the idea and one experiment that shows the pay-off happening. [Word2Vec](../content/papers/word2vec/) is the worked example: read its `paper.yaml` and `visuals.ts` before you write.

Write the pay-off sentence first. Then write the Idea path, the default depth, in at most 13 screens counting the opener, the takeaway and the check:

| #   | Part       | What the screen does                                                                                                                                        | Figure                          |
| --- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | opener     | `heading` is a plain question or promise a beginner would ask. `lead` is two or three sentences: the trouble, what the paper did, what changed. No riddles. | the `watch` link                |
| 2   | `question` | One concrete case, starting from "The cat sat on the \_\_\_" or the course model. What do we want that we cannot yet have?                                  | none                            |
| 3   | `obstacle` | The old way, and exactly how it fails in that case.                                                                                                         | optional, one                   |
| 4   | `idea`     | The idea in plain words, complete without any figure. Then the storyboard.                                                                                  | storyboard (the `watch.visual`) |
| 5   | `works`    | "See it happen": one experiment with one control. With and without. Read the real course model whenever the engine can do it.                               | one, at most two                |
| 6   | `found`    | What the authors compared with what, in plain words, then the number, then whether that is a lot.                                                           | at most one                     |
| 7   | `limits`   | At most two limits, each one sentence of what and one of why it matters. Then `**Illustrations.**` with any credits.                                        | none                            |
| 8   | takeaway   | The pay-off sentence, as you would say it to a friend. Not a summary of the mechanism.                                                                      |                                 |
| 9   | check      | Tests the idea, not a property of the arithmetic. Two hints.                                                                                                |                                 |

Derivations do not sit on the Idea path. Arithmetic traced one operation at a time belongs in "The maths, in full" and in the `maths.json` "Work it out" dialog. "The maths, gently" shows the one gentle idea with at most one control and at most four beats.

### Words

1. **Text and figure are different screens on a phone.** Text before a figure never describes the figure: it says the idea in full and ends with the question the figure answers. Text after a figure states the conclusion in words that stand alone, and never points at a mark ("the yellow box", "the second lane"). Narration of the picture lives inside the figure, in the beat title and the caption.
2. **Only the course's words.** Use "Our words" in the [brand guide](brand.md#our-words), including its list of words that are banned at Idea. The formal term appears once, in bold, after the idea.
3. **Whole sentences.** Subject, verb, a connective where one helps. Twelve to twenty words is normal. Do not compress to fit; cut a sentence instead. Aim for 350 to 500 characters a screen.
4. **Every name in a result is introduced in the same sentence** by what it is ("an earlier method called AdaGrad"). Prefer the description and drop the name when it is not needed later.
5. **Source chips go at the end of the paragraph**, after the final full stop. At most two in a paragraph, never mid-sentence.

### Figures

**The storyboard** shows the idea. Build it with `story()` from `@/visuals/story`; the helper's own comment says how.

- At most five beats at Idea. Each beat has a title of at most 28 characters and one caption sentence of at most 110 characters that says what changed and why it matters.
- The drawing is the figure. It is at least 180px high on a 390 × 664 phone, with type at least 14px and tiles at least 28px. On a phone on its side that relaxes to 120px, 13px and 24px.
- One control row under the drawing: Back and Next, with the beat count in the title. No play, no restart, no sliders or menus at Idea. Extra controls may appear at Closer and In full.
- Every beat shows words or pictures. A number appears only with a unit and a meaning the caption states.
- The last beat ends on the pay-off, visibly. No figure ends on a disclaimer.
- Each beat is complete without motion. Motion is a tween of at most 600ms that shows the change.

**The experiment** has one control (a row of chips, a button or a slider) and a result that the caption puts into a sentence, which changes with the state. It is tagged `real` only if every number comes from the engine, and then a unit test pins what the prose quotes.

**A results figure** is two bars or one picture drawn to scale, with plain labels. Method names may appear as small secondary labels. No log axes at Idea.

Every figure's title is an instruction the reader can carry out. Butter yellow marks the one thing being looked at or chosen, and never a result bar or a whole box.

**Fit.** Nothing scrolls. A figure gets about 354 × 526 on a phone and about 290 × 290 a column on a phone on its side. Linux fonts are a few pixels wider and taller, so leave 12px of slack in both directions. `tests/e2e/fit.spec.ts` presses only the first few buttons of a figure, at Idea, so each paper's own browser test also measures its last beat and its Closer and In full controls.

## 1. Read the primary source and set the scope

Open the version you will cite. Record all authors, publication details, version, URL and the day you checked it. Follow claims to the methods, tables, footnotes and limitations. A headline number alone rarely tells a reader which variant or comparison it belongs to.

Before drafting, make a working table with a row for each claim. Record the claim, exact location, model, data split, baseline, units, direction of improvement and caveat. Record disagreements between text and tables. Explain which figures you used and why. Do not invent a citation for a teaching example.

Use `npm run new:paper -- <id> --title "<published title>" --url <primary-url> --year <year>`. Fill the sources first. Use a short `summary` in your own words or a brief exact `quote`, never both. Put `[[name]]` beside the supported claim. Use `[[ours]]` only for facts about our model. Label later work separately and give each external source its own URL. Keep the paper's stated limits separate from your interpretation.

```yaml
topic: The Transformer
watch: { label: Watch a translation, visual: aiayn-architecture }
sources:
  mask:
    where: Section 3.2.3
    summary: A decoder position can attend only to itself and earlier positions in the shifted output sequence.
```

Give the figure a unique name and register it in the paper's `visuals.ts`. The watch link points to a main-path figure. Check that it opens the correct experiment on a phone. Remove the title from `planned` once the paper is available. Verify the Contents menu, paper shelf and direct links.

## 2. Storyboard before implementation

Write a single question in everyday language. Pick a tiny example readers can follow from input to output. Reuse the same sentence, image, matrix or observation across the explanation. Use the course's cat sentence when it fits. Say explicitly which values you made up for teaching.

| Part     | Reader's question               | What to show                                                          |
| -------- | ------------------------------- | --------------------------------------------------------------------- |
| Question | What am I trying to do?         | A real task with a missing result. Invite a prediction.               |
| Obstacle | Why is that hard?               | Run the previous approach until the difficulty is visible.            |
| Idea     | What changed?                   | Make one intervention, keeping the input fixed.                       |
| Works    | How does it produce the answer? | Follow one item through a complete illustrated mechanism.             |
| Found    | Did it work?                    | Compare like with like on a named dataset, with units and a baseline. |
| Limits   | When might it fail?             | Show a condition the paper identifies and what it leaves unresolved.  |

End with a one-sentence takeaway and a fresh example that checks transfer. Give each wrong option a specific hint and let the learner try again. A correct explanation should identify the mechanism. Put derivations in `more` and make them reachable from every depth.

For every figure, write down the initial scene, the learner's action, the changed marks, the explanation and one way to undo or repeat it. The main path has a storyboard of at most five beats built with `story()`, one experiment and, if it helps, one results figure. A worked calculation belongs in "The maths, in full" and in `maths.json`.

## 3. Make the mechanism visible

Draw an original illustration. For architecture, show a compact route and enlarge the active operation. Keep the input visible and trace the same object through named stages. Show what stays fixed. Make connections land on the objects they connect. Animate a token moving, a contribution entering a sum or a matrix changing shape. A panel bouncing into place teaches none of those operations.

For example, show the English words together. Carry their contextual representations into the decoder as memory. With only the start symbol and “Die” available, block future German words. Draw the selected decoder query reaching back to the English rows. Project the result to candidate scores, choose “Katze”, then carry it into the next input. Keep the English memory fixed. A training view can reveal shifted target words with the future cells crossed out. Explain why those future words do not exist yet during generation.

On the main path, show a sequence as a storyboard of at most five beats built with `story()`: the reader presses Back and Next, and the beat count stays visible. There is no autoplay, so a reader can inspect a settled beat indefinitely. Stepwise arithmetic belongs in "The maths, in full" and in `maths.json`. Stop pending animation on navigation or a new input. Honour reduced motion with the same final states and manual stepping. Keep all actions available by keyboard and touch, with visible focus and names for controls.

## 4. Teach the same experiment at three depths

| Depth   | Visible change                                                       | Example with three invented candidates                                                                       |
| ------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Idea    | Show the object, direction of change and outcome.                    | Highlight the strongest candidate and move it into the output.                                               |
| Closer  | Reveal a comparison, intermediate quantity or reference mark.        | Divide a common track into 70%, 20% and 10%. Let the learner inspect each share.                             |
| In full | Label the operands, operation, units and one numerical substitution. | With scores ln 7, ln 2 and ln 1, exponentiation gives 7, 2 and 1. The first share is 7 / (7 + 2 + 1) = 0.70. |

Change what the reader can see or do at both transitions: an extra control, an extra beat, or a line of notation under the drawing. Do not crowd the Idea drawing with notation. Retain the learner's example, controls, selected item, running or paused state and keyboard focus. Never regenerate a random sample just because depth changed. Keep essential labels, units and controls at every depth.

Use one state object and derive the drawing, numbers and accessible text from it. Use `UI.fig`, `f.say({ idea, closer, full })`, the shared `.depth-closer` and `.depth-full` classes and scoped CSS. Use existing colour tokens, typography and spacing. Pair the yellow selection with a label, position or outline. Label signed axes and keep comparison scales stable. Use distinct shapes as well as colours. Display small nonzero values with adequate precision.

Distinguish what the learner is seeing.

- **Illustration** uses invented examples. Explain the simplification.
- **Real maths** computes the stated formula on disclosed inputs. Let the learner reproduce one answer.
- **Real model** reads actual engine values. Pin the result in a numerical test.
- **Published results or sizes** reproduce the reported values. Store each number once with a table reference. Keep missing values distinct from zero. When joining results, match task, split and measurement method.

## 5. Take every formula apart for a first-time reader

This section is for "The maths, in full" and the `maths.json` dialog. The Idea path teaches the idea without the arithmetic.

Make an inventory of the mathematics in the article, including figure labels, results, shape annotations and optional sections. For each expression, record the question it answers, the illustration that teaches it and the step where a learner can reproduce it. Include intermediate operations hidden inside a name like “average”, “normalise” or “dot product”. A glossary alone leaves the reader to do the hardest part.

1. **Ask a concrete question first.** What will each word contribute to the answer? Draw the words and the result they will build. Let the reader predict which word matters more. Give a direct route to the worked example from the main path at Idea.
2. **Give every quantity a job.** Name the thing being counted, its unit and where it came from. Explain the unfamiliar words before the notation. Pair each symbol with the object it names and keep that pairing as the illustration moves. Explain subscripts as “which one”, a sum as “add these up” and a divisor as “share among this many” when that is what the operation means. Distinguish the size of a grid from multiplying two values.
3. **Show one operation at a time.** Use small numbers and carry the same example through each step. Highlight the inputs, animate the operation and leave its result visible as the next input. Include the reason for each operation. Show a skipped step if a beginner would otherwise have to supply it. For matrix multiplication, pick one row and one column, pair their entries, multiply each pair and add the products to fill one output cell.
4. **Build back to the paper.** At Idea, teach the action with objects and plain words. At Closer, show the counts, arithmetic and a comparison. At In full, put the original notation beside the substituted numbers. Read the equation aloud in ordinary language. Label invented values, approximations, omitted dimensions and any simplifications. Explain what changes in the real model.
5. **Give the answer meaning.** Ask the reader to change one input and predict the effect. Recalculate every dependent mark and number from the same values. Provide a way to step back and try again. End by interpreting the result in the original task and giving a quick sanity check.

### Pick a drawing that explains the operation

Use only the rows you need. Keep the object and its unit in view while the calculation runs.

| Operation                        | What to draw and ask                                                                                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sum or Σ                         | Put the pieces end to end. Which pieces count? Include a row that contributes zero.                                                                              |
| Subtraction and negative numbers | Start on a number line. Turn the second arrow around and follow it. Where do you land if it already pointed left?                                                |
| Multiply by a fraction           | Shade half a strip, then a third of the shaded part. How much of the whole strip remains?                                                                        |
| Divide or average                | Share a pile equally among trays. Point to the trays when naming the number underneath the fraction bar.                                                         |
| Square and square root           | Build a square from its side, then recover the side from the area. Show why opposite slopes have the same square.                                                |
| Exponential and logarithm        | Pair a growth dial with an output bar. Turning the dial forward gives the size. Reading it backwards asks which setting produced that size. Label the base.      |
| Probability and expectation      | Divide the whole strip among outcomes. Give each outcome its fraction of the strip, then add its weighted contribution. Check that the fractions fill the strip. |
| Vectors and matrices             | Treat a vector as an ordered list. Trace one input across a row or column. Include the signs, the products, the running total and the cell that receives it.     |
| Sine and cosine                  | Move a point round a unit circle. Project it onto both axes and trace the two heights as the angle grows. Identify which coordinate is which.                    |

### Worked storyboard for a weighted average

Suppose two words contribute hints of strength 8 and 4 along one feature. We already have the attention shares in this invented example. The question is how to combine the hints.

- **Idea** draws four equal spaces in a tray. Three take the first word's colour and label. One takes the second's. Move a divider to give the second word more space. Which way should the combined hint move?
- **Closer** fills the spaces with 8, 8, 8 and 4. Add to get 28, then share equally across four spaces to get 7. Moving the divider to half and half gives 6. The answer moved towards 4.
- **In full** labels the shares as weights and the hints as values. Show `w₁v₁ + w₂v₂` beside `¾ × 8 + ¼ × 4`. The first word contributes 6 and the second contributes 1. Together they make 7. The weights add to one, so the result must lie between 4 and 8. Real attention repeats this for each feature. This example starts after the scores have been converted to shares.

### Review the maths

Have a reviewer cover the formula and explain the drawing, then cover the drawing and reconstruct the arithmetic from the words. Test a second input and a boundary case against independently calculated answers. Reject unexplained symbols, detached numbers, ambiguous units, mismatched rounding, transitions that obscure a step or drawings that stay the same when an operand changes. Include these checks in the paper's tests and record the mapping from formulas to figures in its README.

## 6. Check what a learner actually sees

Run from the repository root. Replace the example id and include the new paper's regression tests.

```sh
npm run check
npm run format:check
npm run build
npm run check:size
E2E_ONLY=papers,attention-is-all-you-need npx playwright test fit.spec.ts contrast.spec.ts smoke.spec.ts
npm run test:e2e
```

- Open the production build as a new visitor. Choose each depth, use Continue, follow the watch link and optional sections, then return using Back. Check saved progress, reload, source chips, focus return and links to the original.
- Capture each figure at each depth before and after a meaningful action. Compare the drawing with the caption covered. Verify both adjacent depth changes, the arithmetic and the terminal state. Toggle depth in the middle of a non-default example.
- Exercise every beat, every slider endpoint, repeated clicks, rapid reversals and navigation away. Hit the centre of each plotted label and verify the selected item. Check intermediate frames for collisions, cropped arrowheads and stale results.
- Test both themes and reduced motion, all configured viewports, short landscape and 320 × 568. Inspect the longest label, largest value and a near-zero value. Check the static article without JavaScript. Keep size budgets and accessibility checks intact.
- Ask an independent reviewer to explain the mechanism from the drawing, reproduce one calculation, verify the evidence and try to break the controls. Resolve findings, rebuild and have the reviewer check the actual fixes. Report coverage, links and any outstanding limitations accurately.

### Check the drawing against the calculation

Test what the browser actually drew. When a control changes a number, measure the corresponding bar, position, area or group of tiles. Two equal values on one scale must have equal lengths. A nonzero result needs a visible mark. A genuine zero belongs on the baseline. Check labels against their backgrounds and keep connectors clear of digits. For an inverse operation such as a logarithm, use the displayed input to reproduce the answer. Increase the displayed precision near zero if rounding changes the lesson.

Test one worked example with keyboard input at 320 × 568, with reduced motion, in both themes. Visit every stage, including the last one. Repeat with the widest number and a changed sign. Run the same layout checks in Linux Chromium to catch differences in font metrics. Record the state that exposed a bug in a browser regression test.
