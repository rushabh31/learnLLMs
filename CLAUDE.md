# decodeLLMs

A 16-lesson interactive course that explains large language models to complete beginners. It follows one sentence, "The cat sat on the ___", through a real 3,643-number transformer that runs and trains in the browser.

Vite + TypeScript, no UI framework. All words are YAML; all figures are small TypeScript functions. Each lesson is shown as one-screen steps (cut in `src/content/steps.ts`); nothing should need scrolling, and `tests/e2e/fit.spec.ts` enforces it. **Before adding or changing any content, figure or style, read `docs/brand.md`.** The build writes one HTML file per page (`/`, `/lessons/<id>/`, `/papers/`, `/papers/<id>/`, filled from the one frame in `index.html`), so the text is readable without JavaScript.

## Map

```
content/course.yaml              parts and lesson order (lesson numbers come from this order)
content/home/                    start page: home.yaml + visuals.ts
content/lessons/<id>/            ONE FOLDER PER LESSON: lesson.yaml (words) + visuals.ts (figures)
content/papers/<id>/             ONE FOLDER PER RESEARCH PAPER: paper.yaml (words + sources) + visuals.ts (figures)
src/content/schema.ts            the rules for the YAML files (zod); the source of truth for fields and blocks
src/content/load.ts              reads + cross-checks content; render.ts turns it into HTML
src/model/engine.ts              the tiny transformer (forward, backward, Adam, trainer); no DOM
src/model/weights.ts             its trained numbers (generated; do not edit by hand)
src/ui/                          h()/s() DOM helpers and the figure building blocks (fig, toks, bars, slider, chart...)
src/visuals/                     defineVisuals contract + helpers shared by lessons (the trained model())
src/app/                         router, progress, questions, mounting visuals
src/styles/                      tokens.css (colours, type), base, layout, parts (figure kit), lessons (per-figure)
tools/                           content check, new-lesson, new-visual, remove-lesson, train, the Vite plugin
tests/unit, tests/e2e            vitest (engine + content), Playwright (every page, light + dark, at the sizes in playwright.config.ts)
src/visuals/maths.ts             the formulas of the "The maths, in full" sections, shared by figures and tests; no DOM
docs/brand.md                    voice, notation, figure and colour rules. Read it before adding anything.
docs/content-guide.md            how to write content, for humans. Read it before editing content.
DESIGN.md, PRODUCT.md            the look and why; who it is for
```

## Commands

```
npm run dev              site with live reload on YAML and code changes
npm run content:check    validate all YAML and visual names (fast; run after every content edit)
npm run check            content check + typecheck + lint + unit tests
npm run test:e2e         real-browser check of every page (builds first; slow)
npm run build            production build into dist/
npm run new:lesson -- <id> --title "T" [--after <id> | --part <n>]
npm run new:visual -- <lesson-id|home> <visual-name>
npm run remove:lesson -- <id> [--yes]
npm run new:paper -- <id> --title "T" --url <address> --year <yyyy>
npm run check:size       after a build: fails when a page, the script or the styles outgrow their budget
npm run format           prettier
```

Skills for the common jobs: `/add-lesson`, `/add-paper`, `/edit-lesson`, `/remove-lesson`, `/add-visual`, `/check-course`. The `lesson-reviewer` agent reads a lesson as a beginner and fact-checks it; the `paper-reviewer` agent checks a paper explainer against the paper itself.

## Rules for content (these outrank convenience)

1. **One running example**: "The cat sat on the ___". New lessons start from it.
2. **Complete beginner**: plain words first; the formal term once, in bold, after the idea. Maths only inside `more:` sections. "The maths, gently" is for any curious reader. "The maths, in full" (marked `advanced: true`, placed after it) is for readers who want the real formulas: it describes what `src/model/engine.ts` computes, not a textbook transformer, and every formula and quoted number in it has a test in `tests/unit/maths.test.ts`. At most three "Go deeper" links per lesson, in the order gently, in full, "In real LLMs". Details: `docs/brand.md`.
3. **Every idea gets something to touch.** Prefer a figure that reads the real model over a description.
4. **Honest labels**: `tag: 'real'` only when every number shown is computed from the engine. Otherwise `tag: 'sketch'` or a specific label like "Published sizes".
5. **Facts about real models must be verified** against the published paper or model card before they are written. If you cannot verify a number, say so to the user instead of writing it.
6. **Numbers about our own model are never typed by hand** when a variable exists: use `{{params}}`, `{{vocab}}`, `{{sentences}}`, `{{context}}`, `{{lessons}}`, `{{parts}}` in YAML, and read values from `LM`/`model()` in visuals. `tests/unit/engine.test.ts` and `tests/unit/maths.test.ts` pin the ones the prose quotes (for example mat 49%).
7. **Hand-written lesson numbers** ("lesson 4") exist in a few places in text and in visuals. After adding, removing or reordering lessons, grep for `lesson \d` under `content/` and fix them.
8. Writing style: short sentences, no hype, no em dashes, no emoji. Sentence case for headings.

## Rules for code

- TypeScript strict. No `any`. Visuals import from `@/ui`, `@/visuals/*`, `@/model/engine` only; they never touch other lessons' folders. A paper's `visuals.ts` may import other files in its own folder.
- A visual is `(host, ctx) => void`, builds its DOM inside `host`, and must work when called once. Long-running animation uses `UI.loop(host, fn)` so it stops when the learner leaves the lesson.
- Visual names are unique across the course and declared at two-space indent inside `defineVisuals({ ... })` (the content check finds them by that shape).
- Never clone-and-train the shared `model()`; call `model().clone()` first.
- Styling: use the variables in `src/styles/tokens.css`. No hard-coded colours in visuals. Butter yellow (`--mark`) means "being looked at or chosen" and nothing else. Every figure must work at 390px wide and in dark mode.
- Foldables are first-class: the iPhone Duo closed is a short, wide phone (466x678) and open is 626x890, each also on its side. Do not assume a phone is tall; rules for short screens use `max-height`, and side gutters come from `--gut`, which already clears the camera cut-out.
- No new runtime dependencies, external scripts, trackers or network calls. Fonts are self-hosted.
- No horizontal scrolling at any size. The e2e suite fails on it.

## Definition of done

- Content-only change: `npm run content:check` passes, and you have read the lesson top to bottom in `npm run dev` at phone width.
- Anything touching a `visuals.ts`, `src/` or styles: `npm run check` passes and `npm run test:e2e` passes.
- State plainly what you verified and what you did not.
