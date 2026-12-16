---
name: add-visual
description: Add or change an interactive figure (visual, diagram, demo, widget, chart) in a lesson. Use when a concept needs something to touch, or an existing figure should behave or look different.
argument-hint: <lesson-id> <what the learner should be able to do>
---

# Add or change a visual

Request: $ARGUMENTS

A good figure here answers one question the learner already has, lets them change one thing, and shows the consequence at once. One figure, one idea.

1. **Read** `DESIGN.md`, `src/ui/parts.ts` (the building blocks, each documented) and two existing `visuals.ts` files close to what you need. Good models: `content/lessons/guess/visuals.ts` (bars from the real model), `content/lessons/choose/visuals.ts` (sliders), `content/lessons/learn/visuals.ts` (live training with a chart).
2. **Scaffold**: `npm run new:visual -- <lesson-id> <visual-name>`. Names are lower-case with dashes, start with the lesson's short name, and are unique across the course.
3. **Build it** inside `defineVisuals({ ... })`:
   - `const f = UI.fig(host, { do: 'Tap a word ...', tag: 'real' | 'sketch' | 'Custom label' })`. `do` is an instruction that starts with a verb.
   - Put the parts in `f.body` with `UI.add(f.body, [...])`. Controls first, result under them.
   - Call `f.say('...')` on every change with one sentence that says what just happened, using the actual numbers.
   - Real numbers come from `model()` in `@/visuals/shared` and from `@/model/engine`. To train, use `model().clone()` or `new LM.Model(seed)`; never change the shared model.
   - Animation and training loops use `UI.loop(host, fn)` so they stop when the learner leaves.
4. **Look**: reuse classes from `src/styles/parts.css`. New, figure-specific rules go in the matching `src/styles/lessons-a.css` to `lessons-d.css`, using the variables from `tokens.css`. Yellow (`--mark`) only for "being looked at or chosen". No hard-coded colours, no emoji, no icon fonts.
5. **Access**: every control is a real `<button>` or `<input>` with a text label; targets as in `docs/brand.md`, section 11; nothing is told by colour alone; respect `prefers-reduced-motion` (the base styles already shorten transitions).
6. **Place it**: add `- visual: <visual-name>` to the lesson's `body`. Use `{ name: ..., wide: true }` only when the figure truly needs more width than the text.
7. **Check**: `npm run check`, `npm run test:e2e`. Then open it at 390px, 466x678 (a closed foldable), 626x890 (an open one) and laptop width, light and dark, and use every control. Long labels must not be cut off.

Report what the learner can do with it, whether it is real or illustrated, and at which sizes you looked at it.
