---
name: add-lesson
description: Add a new lesson to the course. Use when asked to add, write or draft a lesson, chapter, section or topic (for example "add a lesson on RAG after lesson 15").
argument-hint: <topic> [after <lesson-id>]
---

# Add a lesson

Request: $ARGUMENTS

1. **Read first.** `docs/content-guide.md`, `content/course.yaml`, and the two lessons that will sit before and after the new one (`lesson.yaml` and `visuals.ts`). Match their length, voice and structure.
2. **Agree the plan before writing** if the request leaves it open: the lesson id (short, lower-case, one or two words), where it goes, the one idea it teaches, and the one or two figures that make the idea touchable. One idea per lesson; split it if there are two.
3. **Scaffold**: `npm run new:lesson -- <id> --title "<Title>" --after <lesson-id>` (or `--part <n>`). This creates `content/lessons/<id>/` and adds the line to `course.yaml`.
4. **Write `lesson.yaml`**, replacing every placeholder:
   - Start from "The cat sat on the ___" or say in the first paragraph how this connects to it.
   - Plain words first. Introduce each formal term once, in bold, after the idea.
   - `focus:` names the step of the part's `pipeline` this lesson is about. If no step fits, add one to the part's `pipeline` in `course.yaml`.
   - Maths goes in `more:` under "The maths, gently" and, for the real formulas, "The maths, in full" (`advanced: true`). Follow `docs/brand.md`. Facts about real systems go in `more:` under "In real LLMs".
   - End with `takeaway`, `recap.text` (a dozen words) and a `check` with three options, one clearly right, and a `why`.
5. **Build the figures** in `visuals.ts` (see the `add-visual` skill). Prefer reading the real model (`model()` from `@/visuals/shared`). If the idea is too big for the tiny model, draw an honest illustration and tag it `sketch`.
6. **Verify every fact about real models** (parameter counts, dates, token counts, names) against the paper or model card. If you cannot check one, leave it out and tell the user.
7. **Fix hand-written lesson numbers** that moved: `grep -rnE "lesson [0-9]+" content/`. The `recipe` figure in `content/lessons/today/visuals.ts` and the recap lesson name lessons explicitly.
8. **Check**: `npm run check`, then `npm run test:e2e`. Open the lesson in `npm run dev` at 390px wide, light and dark.
9. Hand the lesson to the `lesson-reviewer` agent and apply what it finds.

Report: where the lesson sits, what the figures do, which facts you verified and from where, and anything you could not verify.
