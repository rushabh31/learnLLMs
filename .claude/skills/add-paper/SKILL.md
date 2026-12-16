---
name: add-paper
description: Add a research paper explainer to the site. Use when asked to add, explain or write up a paper (for example "add an explainer for the LoRA paper").
argument-hint: <paper title or address>
---

# Add a paper

Request: $ARGUMENTS

Read `docs/brand.md` ("Papers"), `docs/content-guide.md` ("Papers") and `content/papers/attention-is-all-you-need/` first. Match its length, voice and structure.

The order matters. Do not write the page before the sources.

1. **Get the paper's own text** (arXiv, the publisher). A blog post, a summary or your memory of the paper does not count. If the text cannot be read, stop and say so. Scaffold with `npm run new:paper -- <id> --title "<Title>" --url <address> --year <yyyy>` (id short, kebab-case). Record the version you read in `paper.version` and today's date in `paper.checked`.
2. **Fill `sources:` first**: the 20 to 45 statements the explainer will rest on. Each gets a short name, its place in the paper (`where`) and the paper's exact words (`quote`, 320 characters at most). Copy the words from the text in front of you. If the paper disagrees with itself, cite the table and say so in a comment at the top of the YAML.
3. **Only then write the six parts**, from the sources: `question`, `obstacle`, `idea`, `works`, `found`, `limits`. Start from "The cat sat on the ___". End each claim with `[[name]]`, and write `[[ours]]` for a number of our own model. Say what the paper says, not what happened later. `limits` holds only what the paper itself states. If a sentence has no source, find one or cut the sentence. Finish with `takeaway` and one `check` question.
4. **Decide which claims our own model can show.** Those become `real` figures: every number on them read from the engine, and every number of our model that the text quotes pinned by a unit test. Everything else is `sketch`, `'Published results'`, `'Published sizes'` or `'Real maths'`. Draw your own figures; never copy the paper's. Numbers from the paper are typed once, in a constant with a comment naming the table or section.
5. **Check, in this order**:
   - `npm run content:check`
   - the figures, in the paper's folder (see the `add-visual` skill for how a figure is built; names start with the paper's short prefix, and their CSS stays in the paper's folder)
   - hand the id to the `paper-reviewer` agent and apply what it finds
   - the definition of done: `npm run check`, `npx prettier --check .` and `npm run test:e2e`. Open the page in `npm run dev` at 390px wide, light and dark.

Report: the address of the page, which version of the paper you read, what the figures do and which of them run on our model, and anything you could not verify.
