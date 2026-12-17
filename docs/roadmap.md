# decodeLLMs: the road to a very large audience

For the owner. Plain language, two pages. The build details are in `SPEC.md`.

## What a billion learners takes

Most of the next billion people to meet this course will open it on a phone, on a slow or costly connection, from a link someone sent them, and many will not read English. So four things matter more than anything else:

1. **A link opens one small page, fast.** Not the whole course.
2. **A shared link shows what it is** in the chat or feed it was sent in.
3. **It costs almost nothing to serve,** so growth never becomes a bill or an outage.
4. **Every claim can be trusted,** however many people write for it.

The course already has the hard part: it is a static site with no accounts, no server and no tracking, and its lessons run a real model in the browser. Nothing here changes that.

## What this round of work does

| Change                           | Before                           | After                                                               |
| -------------------------------- | -------------------------------- | ------------------------------------------------------------------- |
| Opening a lesson downloads       | the whole course, 133 kB of text | that lesson, about 16 kB                                            |
| Opening the start page downloads | the same 133 kB                  | about 10 kB                                                         |
| Fonts on a first visit           | 313 kB                           | 166 kB                                                              |
| Address of a lesson              | `/#context`                      | `/lessons/context/`, with its own title and description for sharing |
| Old links                        |                                  | still work                                                          |
| Research papers                  | none                             | a new kind of page, with "Attention Is All You Need" as the first   |
| A page quietly growing too heavy | nobody notices                   | the build fails                                                     |

**Papers.** Each paper page follows the same six steps: the question, why it was hard, the idea, see it work, what they found, what it left open. Every claim has a small chip beside it; tapping it shows the place in the paper and the paper's own words. The build refuses any sentence with a number in it and no source. Where our own small model can show the idea, the figure runs the real model. Where it cannot, the figure is labelled as the paper's published numbers or as an illustration.

**Writing the next paper** is one command (`npm run new:paper`), one skill (`/add-paper`) and one reviewer that opens the paper and checks every quote.

What was tried and measured before handing over: the page-per-lesson build, old links, progress carried between pages, reading without JavaScript, serving from a sub-folder, and the paper's words at every phone and foldable size. What was not: the eight new figures (specified, not built) and the test changes on GitHub itself.

## What comes later, in this order

**1. A home on the web (first, because three other things wait on it).** Pick the domain and a static host with a worldwide network. The site is plain files, so any of them works and the cost stays near zero at very large numbers. Once the address is known, one setting (`SITE_URL`) switches on full share previews, a sitemap for search engines, and the canonical address of each page. _Your decision: the domain and the host._

**2. A share picture.** A single image shown when a link is shared. The code looks for `public/card.png` and uses it when it is there. Later, one picture per lesson and paper, made at build time. _Your decision: the picture._

**3. A front door for papers.** Today papers are reached from the lesson list, from the end of the course and from the Attention lesson. The start page has no room for a third button on a small phone. When there are five or more papers, the start page should be redrawn with papers as a second way in. _Your decision: how much the start page may change._

**4. More papers.** Suggested next, because each builds on lessons that exist: BERT, GPT-3 ("Language models are few-shot learners"), LoRA, "Scaling laws for neural language models", CLIP. The limit is checking, not writing: each paper needs a person, or the reviewer agent and then a person, to read every quote against the source. _Your decision: the list, and who signs off a paper._

**5. Languages.** This is the largest single step toward a billion. The design is ready for it: all words are already in YAML files, apart from the sentences under figures, which are in code. The plan: move those sentences into the YAML; put each language under its own address (`/hi/lessons/context/`); mark right-to-left languages in the page frame; choose fonts for scripts the current ones do not cover. Two hard questions come with it. The running example, "The cat sat on the ___", works because of English word order, and the small model was trained on English sentences; a faithful version in Hindi or Arabic means a new example and a retrained model for each language, not only translated words. And every translation needs a reader who can check it. _Your decisions: which languages first; whether the model stays English with translated explanation, or is retrained for each language; who reviews._

**6. Works offline.** After the first visit, keep the course on the device so it opens with no connection. Small to build once pages are separate (they now are). It adds one thing to maintain: making sure returning visitors get new versions. _Your decision: none, unless you would rather not._

**7. Lighter still.** Three known savings, each small alone: split the stylesheet so a lesson carries only its own figures' styles (today 15 kB compressed for all of them); load the headline font in one weight range only (132 kB down to about 58 kB, but headlines change shape slightly, so it needs your eye); and ask the browser for the two main fonts earlier. _Your decision: the headline font trade._

**8. Finding things.** With twenty or more papers, a search box and topics on the papers page. It can be built with no server: a small index file made at build time.

**9. Knowing what works.** Today nothing is measured, which is a promise the product makes. If you want to know which lessons people finish, the choices are the host's own visit counts (no code, no cookies), or a small privacy-respecting counter. Either breaks "no trackers" as written unless it stays on your own domain and sets no cookie. _Your decision, and the one to make most carefully._

## Decisions that are yours, in one list

1. Domain and host.
2. The share picture.
3. Which papers, and who signs each one off.
4. Which languages, and whether the model is retrained for each.
5. Whether headlines may change shape slightly for a faster first load.
6. Whether anything at all is measured.
7. Whether others may contribute lessons and papers, and under what licence. A fixed arc, a machine check on sources and a reviewer agent make outside contributions safe to accept; the licence and the invitation are yours.

## Risks to keep in view

- **Trust.** One wrong number about a famous paper, seen by millions, costs more than any slow page. The source chips, the build check and the reviewer exist for this. Keep the rule that a paper is not published until a person has read its quotes against the source.
- **The paper's own errors.** "Attention Is All You Need" gives one score as 41.8 in its table and 41.0 in its text. The explainer uses the table and says so in a note for editors. Expect this in other papers.
- **Copyright.** Explainers quote a sentence at a time and draw their own figures. Never paste a paper's figure or table image.
- **One model, many pages.** Every "real model" figure depends on the same 3,643 numbers. Retraining it changes numbers on many pages; tests pin the ones the text quotes, so a retrain fails loudly instead of quietly making sentences wrong.
