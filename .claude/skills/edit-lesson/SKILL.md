---
name: edit-lesson
description: Change the words of an existing lesson, the start page, or the course outline. Use for rewording, fixing a fact, adding or removing a paragraph, section, folded section or question, reordering lessons, or renaming a part.
argument-hint: <lesson-id> <what to change>
---

# Edit a lesson

Request: $ARGUMENTS

1. Find the file. Words of a lesson: `content/lessons/<id>/lesson.yaml`. Start page: `content/home/home.yaml`. Order, part titles, pipelines: `content/course.yaml`. Words inside a figure (its instruction, labels, the sentence under it): `content/lessons/<id>/visuals.ts`.
   If you only know the lesson by number or title, look it up in `content/course.yaml` (numbers follow the order there).
2. Read the whole lesson before changing a part of it, so the change fits what comes before and after.
3. Make the smallest change that does the job. Keep the voice (`docs/brand.md`): short sentences, plain words, no hype, no em dashes, no emoji. Fields and block types are listed in `docs/content-guide.md`; the exact rules are in `src/content/schema.ts`.
4. YAML care: wrap text in double quotes when it contains `: ` or starts with a quote, `[`, `{`, `*`, `-` or `==`. Do not reflow lines you are not changing.
5. If you change a fact about a real model, verify it against the published source first. If you change a number about our own model, use a `{{variable}}` or check it against the engine; never guess.
6. If the change moves or renumbers lessons, fix hand-written numbers: `grep -rnE "lesson [0-9]+" content/`.
7. `npm run content:check` runs automatically after each edit (a hook). Make it pass. If you touched a `.ts` file, also run `npm run check`.

Report exactly what changed, quoting the new sentence when it is short.
