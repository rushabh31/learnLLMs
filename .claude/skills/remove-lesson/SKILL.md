---
name: remove-lesson
description: Remove a lesson from the course, or take it out of the reading order without deleting it. Use when asked to delete, drop, retire or hide a lesson.
argument-hint: <lesson-id>
---

# Remove a lesson

Request: $ARGUMENTS

Deleting a lesson folder cannot be undone except through git. Confirm with the user before running the command with `--yes`, unless they have already said plainly to delete it.

1. Dry run: `npm run remove:lesson -- <id>`. It lists what would go and which files link to `#<id>`.
2. To **hide** rather than delete: remove only the lesson's line from `content/course.yaml`. The folder stays; the content check will warn that it is unlisted, which is fine.
3. To **delete**: `npm run remove:lesson -- <id> --yes`.
4. Clean up what pointed at it:
   - links `(#<id>)` in other lessons and in `visuals.ts` files (the `recipe` figure in `content/lessons/today/visuals.ts` links to lessons by id);
   - hand-written numbers of the lessons that moved up: `grep -rnE "lesson [0-9]+" content/`;
   - sentences in neighbouring lessons that promise or recall the removed lesson ("next we will...", "as you saw...");
   - if a part is now empty, remove the part from `course.yaml`.
5. `npm run check`, then `npm run test:e2e`.

Report what was removed and every other file you changed because of it.
