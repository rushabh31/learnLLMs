# How to teach a research paper in learnLLMs

Start with something the reader can do. By the end they should be able to predict what changes when they alter one input, explain why it changed and point to the evidence in the paper.

Read [our voice and colours](brand.md), [the YAML reference](content-guide.md) and [figure depth](figure-depth.md). Inspect the actual paper reader before editing. The [Transformer example](../content/papers/attention-is-all-you-need/) shows how to combine a guided illustration, measurements from the browser model and published evidence.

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

For every figure, write down the initial scene, the learner's action, the changed marks, the explanation and one way to undo or repeat it. Plan a guided walkthrough, a controlled comparison and a worked result. They may share a figure if their roles remain clear.

## 3. Make the mechanism visible

Draw an original illustration. For architecture, show a compact route and enlarge the active operation. Keep the input visible and trace the same object through named stages. Show what stays fixed. Make connections land on the objects they connect. Animate a token moving, a contribution entering a sum or a matrix changing shape. A panel bouncing into place teaches none of those operations.

For example, show the English words together. Carry their contextual representations into the decoder as memory. With only the start symbol and “Die” available, block future German words. Draw the selected decoder query reaching back to the English rows. Project the result to candidate scores, choose “Katze”, then carry it into the next input. Keep the English memory fixed. A training view can reveal shifted target words with the future cells crossed out. Explain why those future words do not exist yet during generation.

Show play, pause, previous, next and replay for a long sequence. Keep a step counter visible. A reader should be able to inspect a settled stage indefinitely. Stop pending animation on navigation or a new input. Honour reduced motion with the same final states and manual stepping. Keep all actions available by keyboard and touch, with visible focus and names for controls.

## 4. Teach the same experiment at three depths

| Depth   | Visible change                                                       | Example with three invented candidates                                                                       |
| ------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Idea    | Show the object, direction of change and outcome.                    | Highlight the strongest candidate and move it into the output.                                               |
| Closer  | Reveal a comparison, intermediate quantity or reference mark.        | Divide a common track into 70%, 20% and 10%. Let the learner inspect each share.                             |
| In full | Label the operands, operation, units and one numerical substitution. | With scores ln 7, ln 2 and ln 1, exponentiation gives 7, 2 and 1. The first share is 7 / (7 + 2 + 1) = 0.70. |

Change the drawing at both transitions. A new caption or different colour alone is insufficient. Retain the learner's example, controls, selected item, running or paused state and keyboard focus. Never regenerate a random sample just because depth changed. Keep essential labels, units and controls at every depth.

Use one state object and derive the drawing, numbers and accessible text from it. Use `UI.fig`, `f.say({ idea, closer, full })`, the shared `.depth-closer` and `.depth-full` classes and scoped CSS. Use existing colour tokens, typography and spacing. Pair the yellow selection with a label, position or outline. Label signed axes and keep comparison scales stable. Use distinct shapes as well as colours. Display small nonzero values with adequate precision.

Distinguish what the learner is seeing.

- **Illustration** uses invented examples. Explain the simplification.
- **Real maths** computes the stated formula on disclosed inputs. Let the learner reproduce one answer.
- **Real model** reads actual engine values. Pin the result in a numerical test.
- **Published results or sizes** reproduce the reported values. Store each number once with a table reference. Keep missing values distinct from zero. When joining results, match task, split and measurement method.

## 5. Check what a learner actually sees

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
- Exercise every slider endpoint, repeated clicks, rapid reversals, pause, replay and navigation away. Hit the centre of each plotted label and verify the selected item. Check intermediate frames for collisions, cropped arrowheads and stale results.
- Test both themes and reduced motion, all configured viewports, short landscape and 320 × 568. Inspect the longest label, largest value and a near-zero value. Check the static article without JavaScript. Keep size budgets and accessibility checks intact.
- Ask an independent reviewer to explain the mechanism from the drawing, reproduce one calculation, verify the evidence and try to break the controls. Resolve findings, rebuild and have the reviewer check the actual fixes. Report coverage, links and any outstanding limitations accurately.
