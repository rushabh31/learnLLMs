---
name: check-course
description: Run every check on the course and explain the result in plain words. Use before committing, after a batch of content edits, or when asked whether the site is healthy or ready to publish.
---

# Check the course

Run these in order and stop to fix at the first failure, unless the user only asked for a report.

1. `npm run content:check` — YAML shape, lesson folders, visual names, pipeline steps, question answers.
2. `npm run typecheck` and `npm run lint`.
3. `npm test` — the engine's maths and the numbers the lessons quote (for example mat 49%), plus content rendering.
4. `npm run format:check` (fix with `npm run format`).
5. `npm run test:e2e` — every page at phone, unfolded-phone and laptop size, light and dark: no script errors, every figure drawn, no sideways scrolling, questions and progress work.
6. Things no tool can see; check by reading:
   - hand-written lesson numbers: `grep -rnE "lesson [0-9]+" content/` against the order in `content/course.yaml`;
   - links to lessons: `grep -rnoE "#[a-z][a-z0-9-]+" content/ | sort -u` against the lesson ids;
   - any fact about a real model added since the last check has a source.

Report as a short list: what passed, what failed with the file and the fix, and what you did not run.
