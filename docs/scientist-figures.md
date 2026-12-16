# Scientist lesson figures

The Scientist track figures use measurements from each lesson’s `recipe.ts`. Keep the raw comparison, fixed reference, and current selection on screen together when editing the figure. A width, height, or angle should encode a stated quantity. Use a labelled outline for a hidden, unused, or original state.

The three reading depths use the same run state. Call `f.say({ idea, closer, full })` with the current result. Idea describes the visible effect, Closer names the comparison, and In full substitutes the measured inputs into the calculation or describes the mechanism. Pair the caption with depth-specific marks or quantities in the diagram. Add `.depth-closer` for labels used at Closer and In full, and `.depth-full` for quantities introduced only at In full. Use `UI.trace` for an action’s immediate consequence. A change of reading depth leaves seeds, selections, and completed runs in place.

- **Calibrate and Shrink.** A ruler’s endpoint can move independently of its bit width. Keep the full range or original probability marked. Separate packed table bytes from the dictionary and settings. A half-gap whisker is a bound on unclipped rounding error.
- **Draw and Inspect.** Draw blends the pixels of two stored templates according to their exact weights. Inspect computes activations or edits their projection with weights frozen. The sparse feature split is an illustration.
- **Merge, Pairs, and Parallel.** Merge starts two specialists from shared weights. Pairs compares gains against the frozen reference. Parallel combines the parts by token count before applying one update.
- **Monitor and Steady.** Keep training and held-out measurements distinguishable. Name the slope axis’s logarithmic scale. Timing runs measure durations on the learner’s device. A slope cap is separate from a schedule of step sizes.
- **Search.** Count actual candidates before grouping the display. An unused attempt slot follows early stopping. The branching search drawing uses illustrative scores and the verifier in the writing exercise checks exact library membership.

The browser checks in `tests/e2e/scientist-depth.spec.ts` cover live depth changes during rounding, drawing, activation editing, and distributed training comparisons. They also exercise the attempt tray and clearing a custom preference pair. The lesson unit tests cover the underlying numerical recipes.

At 320 × 568, compact layouts put some controls beside their drawing and bring related measurements closer together. Keep both the controls and their result visible, including the additional labels at In full.
