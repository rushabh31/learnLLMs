# Teaching the maths in a lesson

Open **Maths** on the lesson introduction to choose a topic. From an equation, use **Worked example** to start at the matching calculation. The reader starts at the chosen course depth. Switching depth inside the example keeps the case and step in place. Close the example to return to the lesson.

## Design the explanation

1. List every formula in reading order, including the optional sections. Treat a multi-line block as one calculation and account for every line. Include at least one quantitative example for a lesson without a formula.
2. Start with a question a learner can predict. Pick a small case and change one thing. Use the same operations in the same order for both cases. A learner switching halfway through should be able to see exactly what changed.
3. **Idea** should make sense aloud. Name the objects and say what happens to them. **Closer** adds the arithmetic with units. **In full** keeps those clues and adds the general rule, a symbol key and the substitution for this operation. Explain unusual notation where it first matters. For instance, a natural logarithm asks what power of e gives the input.
4. Give the diagram one quantity and one unit. Use a signed number for a real measurement, including zero. Use `null` when the operation has no comparable quantity. Never chart a probability and a count on the same scale. Check the sign, denominator and units at each step.
5. End by answering the question in words. Explain what the number means for the model. Identify invented values and mark rounded results with ≈. Recalculate from unrounded inputs and try an edge case.

## Authoring and review

Place `maths.json` beside `lesson.yaml`. Each entry in the array corresponds to one formula block in source order, starting at zero. The first entry opens by default. When moving, adding or deleting a formula, update its example at the same time. Use [One guess](../content/lessons/guess/maths.json) as a complete example.

| Field          | What it contains                                                             |
| -------------- | ---------------------------------------------------------------------------- |
| `title`, `ask` | A short topic name and a prediction question                                 |
| `rule`, `key`  | The equation and a plain-language reading of its symbols                     |
| `unit`         | What both cases measure                                                      |
| `cases`        | Two objects, each with a distinct `label` and equally many `steps`           |
| Each step      | An array of plain explanation, arithmetic, substitution and a number or null |

Run `npm run check`, `npm run build`, `npm run check:size` and `npx playwright test lesson-maths.spec.ts`. Verify that the topic opened by each formula actually explains that formula. The count test alone cannot detect a swap. Review both cases at every depth on narrow and wide screens, including replay, keyboard dismissal, dark theme and reduced motion. Ask an independent reviewer to check the calculations and rendered examples before publishing.

The Papers shelf spans publication years from oldest to newest. Each tab shows the years of the papers it contains. Contents follows the same order. For equal years, titles break the tie.
