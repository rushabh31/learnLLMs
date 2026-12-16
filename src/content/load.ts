/**
 * Reads the YAML content from disk, checks it, and returns one tidy Course object.
 * Used by the Vite plugin (to build the pages) and by `npm run content:check`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml, YAMLParseError } from 'yaml';
import type { z } from 'zod';
import * as LM from '../model/engine';
import { courseSchema, homeSchema, lessonSchema, type Block, type CourseFile, type HomeFile, type LessonFile } from './schema';

export interface Issue {
  level: 'error' | 'warning';
  /** path relative to the project root */
  file: string;
  message: string;
}

export interface Lesson extends Omit<LessonFile, 'focus'> {
  id: string;
  /** position in the course, counted from 1 */
  n: number;
  /** index into course.parts */
  part: number;
  /** first and last highlighted step of the part's pipeline (indexes), or null */
  focus: [number, number] | null;
  /** folder of the lesson, relative to the project root */
  dir: string;
}

export interface Course {
  meta: CourseFile;
  home: HomeFile;
  lessons: Lesson[];
  /** visual name -> id of the folder whose visuals.ts defines it ('home' or a lesson id) */
  visuals: Record<string, string>;
  /** values available in text as {{name}} */
  vars: Record<string, string>;
}

export interface LoadResult {
  course: Course | null;
  issues: Issue[];
  /** every file that was read, for the dev server to watch */
  files: string[];
}

export const CONTENT_DIR = 'content';

const num = (n: number): string => n.toLocaleString('en-US');

/** Names declared inside `defineVisuals({ ... })` in a visuals.ts file. */
export function visualNames(source: string): string[] {
  const start = source.indexOf('defineVisuals(');
  if (start < 0) return [];
  const names: string[] = [];
  const re = /^ {2}(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][\w$]*))\s*(?::|\()/gm;
  re.lastIndex = start;
  for (let m = re.exec(source); m; m = re.exec(source)) names.push((m[1] ?? m[2] ?? m[3])!);
  return names;
}

/** Every visual block in a list of blocks. */
export function visualsIn(blocks: readonly Block[]): Extract<Block, { type: 'visual' }>[] {
  return blocks.filter((b): b is Extract<Block, { type: 'visual' }> => b.type === 'visual');
}

export function loadCourse(root: string): LoadResult {
  const issues: Issue[] = [];
  const files: string[] = [];
  const rel = (p: string): string => relative(root, p).replace(/\\/g, '/');
  const error = (file: string, message: string): void => void issues.push({ level: 'error', file: rel(file), message });
  const warn = (file: string, message: string): void => void issues.push({ level: 'warning', file: rel(file), message });

  /** Read one YAML file and check it against a schema. Returns null (and records why) when it is not usable. */
  function read<S extends z.ZodType>(file: string, schema: S): z.output<S> | null {
    files.push(file);
    if (!existsSync(file)) {
      error(file, 'file is missing');
      return null;
    }
    let raw: unknown;
    try {
      raw = parseYaml(readFileSync(file, 'utf8'));
    } catch (e) {
      error(file, e instanceof YAMLParseError ? `YAML syntax: ${e.message}` : String(e));
      return null;
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) error(file, `${issue.path.length ? issue.path.join('.') + ': ' : ''}${issue.message}`);
      return null;
    }
    return parsed.data;
  }

  const contentDir = join(root, CONTENT_DIR);
  const lessonsDir = join(contentDir, 'lessons');
  const courseFile = join(contentDir, 'course.yaml');
  const meta = read(courseFile, courseSchema);
  const home = read(join(contentDir, 'home', 'home.yaml'), homeSchema);

  // visuals: scan every visuals.ts for the names it defines
  const visuals: Record<string, string> = {};
  const scan = (id: string, file: string): void => {
    if (!existsSync(file)) return;
    files.push(file);
    for (const name of visualNames(readFileSync(file, 'utf8'))) {
      if (visuals[name] && visuals[name] !== id)
        error(file, `visual "${name}" is already defined in ${visuals[name]}; names must be unique across the course`);
      visuals[name] = id;
    }
  };
  scan('home', join(contentDir, 'home', 'visuals.ts'));
  const folders = existsSync(lessonsDir) ? readdirSync(lessonsDir).filter((d) => statSync(join(lessonsDir, d)).isDirectory()) : [];
  for (const d of folders) scan(d, join(lessonsDir, d, 'visuals.ts'));

  const lessons: Lesson[] = [];
  if (meta) {
    const listed = new Set<string>();
    meta.parts.forEach((part, pi) => {
      for (const id of part.lessons) {
        if (listed.has(id)) {
          error(courseFile, `lesson "${id}" is listed twice`);
          continue;
        }
        listed.add(id);
        const dir = join(lessonsDir, id);
        const file = join(dir, 'lesson.yaml');
        if (!existsSync(dir)) {
          error(courseFile, `lesson "${id}" is listed in part ${pi + 1} but the folder content/lessons/${id}/ does not exist`);
          continue;
        }
        const data = read(file, lessonSchema);
        if (!data) continue;
        let focus: [number, number] | null = null;
        if (data.focus) {
          const [a, b] = typeof data.focus === 'string' ? [data.focus, data.focus] : data.focus;
          const ia = part.pipeline.indexOf(a);
          const ib = part.pipeline.indexOf(b);
          for (const [name, i] of [
            [a, ia],
            [b, ib],
          ] as const) {
            if (i < 0) error(file, `focus: "${name}" is not a step of this part's pipeline (${part.pipeline.join(', ')})`);
          }
          if (ia >= 0 && ib >= 0) focus = [Math.min(ia, ib), Math.max(ia, ib)];
        }
        const all = [...data.body, ...data.more.flatMap((m) => m.body)];
        for (const v of visualsIn(all)) {
          if (!visuals[v.name])
            error(file, `visual "${v.name}" is not defined in any visuals.ts (known: ${Object.keys(visuals).length} visuals)`);
        }
        for (const b of all) {
          if (b.type === 'quiz' && b.quiz.good_from > b.quiz.questions.length)
            error(file, 'quiz.good_from is larger than the number of questions');
        }
        if (!data.check && !all.some((b) => b.type === 'quiz'))
          warn(file, 'no check question and no quiz: this lesson can never be marked done');
        if (!data.takeaway && !all.some((b) => b.type === 'recap'))
          warn(file, 'no takeaway: the lesson has no "In one line" summary and no recap text');
        lessons.push({ ...data, focus, id, n: lessons.length + 1, part: pi, dir: rel(dir) });
      }
    });
    for (const d of folders) {
      if (!listed.has(d))
        warn(join(lessonsDir, d), `folder is not listed in content/course.yaml, so this lesson is not part of the course`);
    }
    const ids = new Set(lessons.map((l) => l.id));
    for (const l of lessons) {
      for (const b of [...l.body, ...l.more.flatMap((m) => m.body)]) {
        if (b.type === 'quiz' && b.quiz.completes && !ids.has(b.quiz.completes))
          error(join(root, l.dir, 'lesson.yaml'), `quiz.completes: there is no lesson "${b.quiz.completes}"`);
      }
    }
    if (ids.has('home')) error(courseFile, '"home" is reserved for the start page and cannot be a lesson id');
  }
  if (home && !visuals[home.demo.visual])
    error(join(contentDir, 'home', 'home.yaml'), `demo.visual: "${home.demo.visual}" is not defined in any visuals.ts`);

  // visuals that no page uses
  if (meta && home) {
    const used = new Set<string>([home.demo.visual]);
    for (const l of lessons) for (const v of visualsIn([...l.body, ...l.more.flatMap((m) => m.body)])) used.add(v.name);
    for (const [name, owner] of Object.entries(visuals)) {
      if (!used.has(name))
        warn(
          join(contentDir, owner === 'home' ? 'home' : `lessons/${owner}`, 'visuals.ts'),
          `visual "${name}" is defined but not used by any page`,
        );
    }
  }

  const failed = issues.some((i) => i.level === 'error') || !meta || !home;
  const vars: Record<string, string> = {
    lessons: String(lessons.length),
    parts: String(meta?.parts.length ?? 0),
    params: num(new LM.Model(1).n),
    vocab: String(LM.V),
    sentences: num(LM.library().length),
    context: String(LM.T),
  };
  return { course: failed ? null : { meta: meta!, home: home!, lessons, visuals, vars }, issues, files };
}

/** One line per issue, ready for the terminal. */
export function formatIssues(issues: readonly Issue[]): string {
  return issues.map((i) => `${i.level === 'error' ? 'error  ' : 'warning'}  ${i.file}\n         ${i.message}`).join('\n');
}
