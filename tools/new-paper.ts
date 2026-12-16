/**
 * npm run new:paper -- <id> --title "Title of the paper" --url <address> --year <yyyy>
 *
 * Makes content/papers/<id>/ with a starter paper.yaml and visuals.ts. Nothing else is touched:
 * every folder in content/papers/ is a paper, so there is no list to add it to.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RESERVED } from '../src/content/load';
import { ROOT, args, fail } from './lib';

const { words, opt } = args();
const id = words[0];
const { title, url } = opt;
const year = Number(opt.year);
if (!id || !title || title === 'true' || !url || !opt.year)
  fail('Usage: npm run new:paper -- <id> --title "Title of the paper" --url <address> --year <yyyy>');
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id))
  fail(`"${id}" cannot be a paper id. Use kebab-case: lower-case letters and digits, words joined by one dash, starting with a letter.`);
if (RESERVED.includes(id)) fail(`"${id}" is used by the site as an address and cannot be a paper id.`);
if (!URL.canParse(url)) fail(`--url ${url}: write the whole address, for example https://arxiv.org/abs/1706.03762`);
if (!Number.isInteger(year) || year < 1900 || year > 2100) fail(`--year ${opt.year}: write the year as four digits, for example 2017.`);

const dir = join(ROOT, 'content/papers', id);
if (existsSync(dir)) fail(`content/papers/${id}/ already exists.`);

const visual = `${id}-demo`;

// No digits in anything a reader sees: the content check wants a [[source]] beside every number.
const yaml = `# A paper, explained. How this file works: docs/content-guide.md, "Papers".
# Check your edits with: npm run content:check
#
# Fill \`sources\` first, from the paper's own text. Then write the six parts from the sources.
# Every claim about the paper ends with [[name]]. [[ours]] marks a number of our own small model.

title: ${JSON.stringify(title)}
subtitle: One line in plain words on what the paper is about
heading: The big headline of the page
lead: Two or three plain sentences. Start from “The cat sat on the ___” and say what this paper changed about it.

paper:
  authors:
    - Every author, as printed on the paper
  year: ${year}
  url: ${JSON.stringify(url)}
  version: The version you read, with its date
  # the day you checked every source against the paper
  checked: "0000-00-00"

# ids of lessons that help before reading this page
needs: []

sources:
  example:
    where: Abstract
    quote: Replace this with the paper’s own words, copied exactly.

question:
  - heading: A question the reader can picture
  - text: What the authors wanted to know, in the running example’s terms. End each claim with its source [[example]].

obstacle:
  - heading: What made it hard
  - text: What stood in the way before this paper.

idea:
  - heading: The one idea
  - text: The one idea of the paper, in plain words, and then a figure that lets the reader touch it.
  - visual: ${visual}

works:
  - heading: The idea, running
  - text: The idea running, on our own small model wherever it can show it.

found:
  - heading: What came out
  - text: The results the paper reports, each with the table or section it comes from.

limits:
  - heading: What is still open
  - text: Limits and open questions that the paper itself states. Nothing from later work.

takeaway: The whole paper in one or two sentences, with no new idea.

check:
  question: One question that tests the main idea?
  options:
    - A tempting wrong answer
    - The right answer
    - Another wrong answer
  answer: 2
  why: One or two sentences on why that is right.
`;

const ts = `/* Figures for the paper "${id}". Names here are used by "- visual: name" in paper.yaml. */
import { UI, h } from '@/ui';
import { defineVisuals } from '@/visuals/define';

export default defineVisuals({
  '${visual}': (host) => {
    const f = UI.fig(host, { do: 'Say what the reader should do here', tag: 'sketch' });
    UI.add(f.body, [h('p.note', 'Controls go here.')]);
    UI.add(f.side, [h('div.pad', 'What they change goes here.')]);
    f.say('One sentence that explains what is on screen.');
  },
});
`;

mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'paper.yaml'), yaml);
writeFileSync(join(dir, 'visuals.ts'), ts);

console.log(`Made content/papers/${id}/ (paper.yaml, visuals.ts). Next:
  1. Read the paper, then fill in "paper:" and "sources:" in paper.yaml: each place, with the paper's exact words.
  2. Write the six parts from those sources, and replace the placeholder figure "${visual}" in visuals.ts.
  3. Run "npm run content:check", read the page in "npm run dev", then hand it to the paper-reviewer agent.`);
