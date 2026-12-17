---
name: add-paper
description: Add a research paper explainer to the site. Use when asked to add, explain or write up a paper (for example "add an explainer for the LoRA paper").
argument-hint: <paper title or address>
---

# Add a paper

Request: $ARGUMENTS

Start with [the paper authoring guide](../../../docs/paper-authoring.md). Read `docs/brand.md` ("Papers"), `docs/content-guide.md` ("Papers") and `content/papers/attention-is-all-you-need/` first. Match its length, voice and structure.

The order matters. Do not write the page before the sources.

1. **Get the paper's own text** (arXiv, the publisher). A blog post, a summary or your memory of the paper does not count. If the text cannot be read, stop and say so. Scaffold with `npm run new:paper -- <id> --title "<Title>" --url <address> --year <yyyy>` (id short, kebab-case). Record the version you read in `paper.version` and today's date in `paper.checked`.
2. **Fill `sources:` first**: the claims the explainer relies on. Give each a short name and a precise location in the paper (`where`). Include either a faithful paraphrase (`summary`) or a brief exact excerpt (`quote`), up to 320 characters. If the paper disagrees with itself, cite the table and say so in a comment at the top of the YAML.
3. **Only then write the six parts**, from the sources: `question`, `obstacle`, `idea`, `works`, `found`, `limits`. Start from a concrete example the reader can follow through the whole mechanism. End each claim with `[[name]]`, and write `[[ours]]` for a number of our own model. Say what the paper says, not what happened later. `limits` holds only what the paper itself states. If a sentence has no source, find one or cut the sentence. Finish with `takeaway` and one `check` question.
4. **Decide which claims our own model can show.** Those become `real` figures: every number on them read from the engine, and every number of our model that the text quotes pinned by a unit test. Everything else is `sketch`, `'Published results'`, `'Published sizes'` or `'Real maths'`. Draw your own figures; never copy the paper's. Numbers from the paper are typed once, in a constant with a comment naming the table or section.
5. **Storyboard and build the visual explanation.** Link the storyboard with `watch` and give the paper a short `topic`. Design the drawing, interaction and settled result at Idea, Closer and In full. Keep the reader’s choices while changing depth. Remove the published title from the planned list.
6. **Follow the explanation pattern** at the top of the guide. Write the pay-off sentence first: what a reader could tell a friend the paper made possible. Show the idea as a storyboard of at most five beats built with `story()`, then one experiment with one control. Arithmetic appears only in "The maths, in full" and in `maths.json`, following section 5 of the guide. Map formulas to figures in the paper README and test a changed input.
7. **Check the rendered page** following the guide.
   - `npm run content:check`
   - the figures, in the paper's folder (see the `add-visual` skill for how a figure is built; names start with the paper's short prefix, and their CSS stays in the paper's folder)
   - hand the id and captures of all three depths to the `paper-reviewer` agent. Apply its findings and have the reviewer verify the fixes
   - the definition of done: `npm run check`, `npx prettier --check .` and `npm run test:e2e`. Open the page in `npm run dev` at 390px wide, light and dark.

Report: the address of the page, which version of the paper you read, what the figures do and which of them run on our model, and anything you could not verify.
