/**
 * npm run content:check
 * Reads every YAML file under content/, checks it against the rules in src/content/schema.ts,
 * and prints what is wrong in plain words. Exits with an error code when something must be fixed.
 */
import { formatIssues, loadCourse } from '../src/content/load';

const { course, issues } = loadCourse(process.cwd());
// one text block is never split across two screens, so it has to fit on one
for (const l of course?.lessons ?? [])
  for (const b of [...l.body, ...l.more.flatMap((m) => m.body)])
    if (b.type === 'text' && b.md.length > 900)
      issues.push({
        level: 'error',
        file: `${l.dir}/lesson.yaml`,
        message: `split this paragraph: it is ${b.md.length} characters and one screen holds about 600 ("${b.md.slice(0, 60)}...")`,
      });
const errors = issues.filter((i) => i.level === 'error');
const warnings = issues.filter((i) => i.level === 'warning');

if (issues.length) console.log(formatIssues(issues) + '\n');
if (!course || errors.length) {
  console.log(
    `Content check failed: ${errors.length} error${errors.length === 1 ? '' : 's'}, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.`,
  );
  process.exit(1);
}
const visuals = Object.keys(course.visuals).length;
console.log(
  `Content is fine: ${course.lessons.length} lessons in ${course.meta.parts.length} parts, ${visuals} visuals` +
    (warnings.length ? `, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}.` : '.'),
);
