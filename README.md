<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/decodellms-still.svg">
  <img src="docs/assets/decodellms-intro.svg" alt="decodeLLMs, LLMs from scratch. The model completes “The cat sat on the ___” with “mat” before the words move aside to reveal the logo.">
</picture>

**decodeLLMs** introduces large language models to complete beginners. In 30 short lessons, you’ll follow one sentence through a real transformer with 3,643 numbers and train it in your browser.

- **Content is YAML.** One folder per lesson. Add, edit, reorder or remove lessons without touching the app.
- **Figures are small TypeScript functions** that sit next to the lesson they belong to and read a real model.
- **Static output.** `npm run build` writes plain files into `dist/`. No server, no accounts, no tracking.

## Start

Needs Node 20 or newer.

```bash
npm install
npm run dev          # http://localhost:5173, reloads when you save a YAML or code file
```

## Change the content

```
content/
  course.yaml                 parts and the order of lessons
  home/home.yaml              the start page
  lessons/<id>/lesson.yaml    one lesson: its words, sections and question
  lessons/<id>/visuals.ts     the interactive figures that lesson uses
```

| Job             | How                                                                                   |
| --------------- | ------------------------------------------------------------------------------------- |
| Edit a lesson   | Change `content/lessons/<id>/lesson.yaml`                                             |
| Add a lesson    | `npm run new:lesson -- rag --title "Looking things up" --after today`                 |
| Remove a lesson | `npm run remove:lesson -- rag` (dry run), then add `--yes`                            |
| Reorder         | Move lines under `lessons:` in `content/course.yaml`                                  |
| Add a figure    | `npm run new:visual -- rag rag-search`, then add `- visual: rag-search` to the lesson |
| Check your work | `npm run content:check`                                                               |

The full reference, with every field and block type, is in [docs/content-guide.md](docs/content-guide.md).

## With Claude Code

The repository is set up so Claude Code can manage content safely:

- `CLAUDE.md` gives it the map of the project and the rules of the course.
- Skills: `/add-lesson`, `/edit-lesson`, `/remove-lesson`, `/add-visual`, `/check-course`.
- The `lesson-reviewer` agent reads a lesson as a beginner would and checks its facts.
- A hook runs the content check after every edit under `content/`, so mistakes are caught in the same turn.

Try: `/add-lesson retrieval: how assistants look things up, after today`.

## Commands

| Command                 | What it does                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`           | Development server                                                                                                            |
| `npm run build`         | Content check, type check, production build into `dist/`                                                                      |
| `npm run preview`       | Serve the built site                                                                                                          |
| `npm run content:check` | Validate every YAML file and figure name                                                                                      |
| `npm run check`         | Content check, types, lint, unit tests                                                                                        |
| `npm test`              | Unit tests: the model's maths, the numbers the lessons quote, content rendering                                               |
| `npm run test:e2e`      | Walks every screen in a real browser at phone, foldable (closed and open, both ways up) and laptop sizes: fit, contrast, keys |
| `npm run format`        | Prettier                                                                                                                      |
| `npm run train`         | Retrain the tiny model in Node (reports only; `-- --write` replaces the shipped weights)                                      |

## How it fits together

```
content/*.yaml ──► src/content (zod schema, loader, renderer) ──► tools/vite-plugin-course ──► one index.html per page
                                                                                      └─► virtual:course (lesson list)
content/**/visuals.ts ──► loaded on demand, one small chunk per lesson ──► src/app mounts them into the page
src/model/engine.ts ──► the transformer: forward pass, backpropagation, Adam, trainer (no dependencies)
```

Every lesson is its own HTML file (`/lessons/<id>/`), written when the site is built, so the text is there before any script runs. Research papers explained are a second kind of page (`/papers/<id>/`), one folder each in `content/papers/`; start one with `npm run new:paper`. Each lesson's figures load only when that lesson is opened. Progress and the light or dark choice are kept in the browser's local storage.

## Publish

`dist/` is a static site with relative paths, so it works from any folder on any static host (GitHub Pages, Netlify, Cloudflare Pages, an S3 bucket). CI in `.github/workflows/ci.yml` runs every check and uploads `dist/` as a build artifact; no deployment is configured yet.

## Design

Soft pastel, calm, built for reading on a phone. The reasons and the full token list are in [DESIGN.md](DESIGN.md).
