/**
 * npm run remove:lesson -- <id> [--yes]
 *
 * Takes a lesson out of content/course.yaml and deletes its folder.
 * Without --yes it only shows what would happen, and where other lessons still point at this one.
 */
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, args, fail, find, lessonDir, lessonsOf, readCourse, testFile, writeCourse } from './lib';

const { words, opt } = args();
const id = words[0];
if (!id) fail('Usage: npm run remove:lesson -- <id> [--yes]');

const { doc, parts } = readCourse();
const where = find(parts, id);
const dir = lessonDir(id);
if (!where && !existsSync(dir)) fail(`There is no lesson "${id}".`);

// other files that link to this lesson or use one of its visuals
const mentions: string[] = [];
const scan = (d: string): void => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (p === dir) continue;
    if (e.isDirectory()) scan(p);
    else if (/\.(yaml|ts)$/.test(e.name) && new RegExp(`#${id}\\b`).test(readFileSync(p, 'utf8'))) mentions.push(p.replace(ROOT + '/', ''));
  }
};
scan(join(ROOT, 'content'));

if (opt.yes !== 'true') {
  console.log(`This would remove "${id}":`);
  if (where) console.log(`  - its line in part ${where[0] + 1} of content/course.yaml`);
  if (existsSync(dir)) console.log(`  - the folder content/lessons/${id}/ and everything in it`);
  if (existsSync(testFile(id))) console.log(`  - tests/unit/lessons/${id}.test.ts`);
  if (mentions.length) console.log(`These files link to #${id} and would need editing:\n  ${mentions.join('\n  ')}`);
  console.log('Lessons after it are renumbered automatically. Text that names a lesson number by hand is not.');
  console.log(`Run it for real with: npm run remove:lesson -- ${id} --yes`);
  process.exit(0);
}

if (where) {
  lessonsOf(parts[where[0]]).items.splice(where[1], 1);
  writeCourse(doc);
}
if (existsSync(dir)) rmSync(dir, { recursive: true });
rmSync(testFile(id), { force: true });
console.log(`Removed the lesson "${id}".`);
if (mentions.length) console.log(`Still linking to #${id}:\n  ${mentions.join('\n  ')}`);
console.log('Now run: npm run content:check');
