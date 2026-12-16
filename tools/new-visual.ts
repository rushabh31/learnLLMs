/**
 * npm run new:visual -- <lesson-id | home> <visual-name>
 *
 * Adds an empty, working visual to the lesson's visuals.ts and prints the line to put in lesson.yaml.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCourse } from '../src/content/load';
import { ROOT, args, fail, lessonDir } from './lib';

const { words } = args();
const [lesson, name] = words;
if (!lesson || !name) fail('Usage: npm run new:visual -- <lesson-id | home> <visual-name>');
if (!/^[a-z][a-z0-9-]*$/.test(name)) fail(`"${name}" cannot be a visual name. Use lower-case letters, digits and dashes.`);

const dir = lesson === 'home' ? join(ROOT, 'content/home') : lessonDir(lesson);
if (!existsSync(dir)) fail(`There is no folder for "${lesson}". Make the lesson first: npm run new:lesson -- ${lesson}`);

const taken = loadCourse(ROOT).course?.visuals[name];
if (taken) fail(`A visual called "${name}" already exists (in "${taken}"). Visual names are unique across the course.`);

const file = join(dir, 'visuals.ts');
const entry = `  '${name}': (host) => {
    const f = UI.fig(host, { do: 'Say what the learner should do here', tag: 'sketch' });
    UI.add(f.body, [h('p.note', 'Controls go here.')]);
    // results go in f.side: beside the controls on landscape screens, below them otherwise
    UI.add(f.side, [h('div.pad', 'What they change goes here.')]);
    f.say('One sentence that explains what is on screen.');
  },
`;

if (!existsSync(file)) {
  writeFileSync(
    file,
    `/* Visuals for "${lesson}". Names here are used by "- visual: name" in the YAML file next to this one. */
import { UI, h } from '@/ui';
import { defineVisuals } from '@/visuals/define';

export default defineVisuals({
${entry}});
`,
  );
} else {
  const src = readFileSync(file, 'utf8');
  const end = src.lastIndexOf('\n});');
  if (!src.includes('defineVisuals({') || end < 0)
    fail(`${file} does not end with a defineVisuals({ ... }); block, so the visual was not added.`);
  writeFileSync(file, src.slice(0, end + 1) + '\n' + entry + src.slice(end + 1));
}

console.log(`Added the visual "${name}" to ${file.replace(ROOT + '/', '')}.`);
console.log(`Show it in the lesson by adding this line to the body in the YAML file:\n  - visual: ${name}`);
