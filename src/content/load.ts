/**
 * Reads the YAML content from disk, checks it, and returns one tidy Course object.
 * Used by the Vite plugin (to build the pages) and by `npm run content:check`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml, YAMLParseError } from 'yaml';
import type { z } from 'zod';
import * as LM from '../model/engine';
import { conceptSchema, type Concept } from '../visuals/concept-data';
import type { Topic } from './maths';
import { toPaperSteps, toSteps } from './steps';
import {
  courseSchema,
  homeSchema,
  lessonSchema,
  paperSchema,
  papersSchema,
  SECTIONS,
  type Block,
  type CourseFile,
  type HomeFile,
  type LessonFile,
  type PaperFile,
  type PapersFile,
} from './schema';

export interface Issue {
  level: 'error' | 'warning';
  /** path relative to the project root */
  file: string;
  message: string;
}

export interface Lesson extends Omit<LessonFile, 'focus'> {
  id: string;
  concept?: Concept;
  hasMaths?: boolean;
  maths?: Topic[];
  /** position in the course, counted from 1 */
  n: number;
  /** index into course.parts */
  part: number;
  /** first and last highlighted step of the part's pipeline (indexes), or null */
  focus: [number, number] | null;
  /** folder of the lesson, relative to the project root */
  dir: string;
}

export interface Paper extends PaperFile {
  maths?: Topic[];
  id: string;
  /** folder of the paper, relative to the project root */
  dir: string;
}

export interface Course {
  meta: CourseFile;
  home: HomeFile;
  lessons: Lesson[];
  /** the words of the papers list, or null when there is no content/papers/ folder */
  papersPage: PapersFile | null;
  /** oldest paper first */
  papers: Paper[];
  /** visual name -> the folder under content/ whose visuals.ts defines it: 'home', 'lessons/<id>' or 'papers/<id>' */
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

/** Every block of a lesson or a paper: the main path, then the optional steps. */
export const blocksOf = (l: Pick<Lesson, 'body' | 'more'>): Block[] => [...l.body, ...l.more.flatMap((m) => m.body)];
export const paperBlocks = (p: PaperFile): Block[] => [...SECTIONS.flatMap((k) => p[k]), ...p.more.flatMap((m) => m.body)];

/** Folder names that can never be an id, because the site uses them as addresses. */
export const RESERVED = ['home', 'lessons', 'papers', 'assets'];

/** Every visual block in a list of blocks. */
export function visualsIn(blocks: readonly Block[]): Extract<Block, { type: 'visual' }>[] {
  return blocks.filter((b): b is Extract<Block, { type: 'visual' }> => b.type === 'visual');
}

type Problem = Omit<Issue, 'file'>;

/** The most screens a page can have: the pager draws one mark for each, in one row on a 390px phone. */
export const MAX_STEPS = 24;
/** A paper's six parts are all on the main path and cannot be split over two pages, so it gets a little more. */
export const MAX_PAPER_STEPS = 28;
/** What one tab of the lesson list can show on a phone without scrolling. */
export const TRACK_LESSONS = 16;
export const TRACK_PARTS = 5;

/** The track a part belongs to. A course without `tracks` is one track with no name. */
export const trackOf = (meta: CourseFile, part: number): string => meta.parts[part].track ?? meta.tracks?.[0] ?? '';

/** What can be wrong with the tracks of course.yaml. */
export function checkTracks(meta: CourseFile): Problem[] {
  const problems: Problem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', message });
  const tracks = meta.tracks ?? [''];
  const seen: string[] = [];
  meta.parts.forEach((part, pi) => {
    if (part.track && !meta.tracks?.includes(part.track)) error(`part ${pi + 1}: there is no track "${part.track}" in tracks`);
    const t = trackOf(meta, pi);
    if (t === seen.at(-1)) return;
    if (seen.includes(t)) error(`part ${pi + 1}: the parts of the track "${t}" must be next to each other`);
    seen.push(t);
  });
  if (seen.join('\n') !== tracks.filter((t) => seen.includes(t)).join('\n')) error('the parts are not in the order of tracks');
  for (const t of tracks) {
    const parts = meta.parts.filter((_, pi) => trackOf(meta, pi) === t);
    const lessons = parts.reduce((n, p) => n + p.lessons.length, 0);
    const name = t ? `the track "${t}"` : 'the course';
    if (!parts.length) error(`${name} has no parts`);
    if (lessons > TRACK_LESSONS)
      error(`${name} has ${lessons} lessons; ${TRACK_LESSONS} is what the lesson list can show on a phone without scrolling`);
    if (parts.length > TRACK_PARTS)
      error(`${name} has ${parts.length} parts; ${TRACK_PARTS} is what the lesson list can show on a phone without scrolling`);
  }
  return problems;
}

/** What can be wrong with the sections and the length of one lesson. `earlier` holds the ids of the lessons before it. */
export function checkLesson(lesson: Lesson, course: Pick<Course, 'meta' | 'lessons'>, earlier: ReadonlySet<string>): Problem[] {
  const problems: Problem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', message });
  for (const n of lesson.needs) if (!earlier.has(n)) error(`needs: "${n}" is not a lesson that comes before this one`);
  if (lesson.more.length > 3) error(`more: this lesson has ${lesson.more.length} sections; three is the most`);
  if (lesson.more.filter((m) => m.advanced).length > 1) error('more: only one section of a lesson can be `advanced: true`');
  const n = toSteps(lesson, course).length;
  if (n > MAX_STEPS)
    error(`this lesson has ${n} screens; ${MAX_STEPS} is the most the pager can mark on a phone. Shorten a section or split the lesson`);
  return problems;
}

const schemaProblems = (e: z.ZodError): Problem[] =>
  e.issues.map((i) => ({ level: 'error', message: `${i.path.length ? i.path.join('.') + ': ' : ''}${i.message}` }));

/**
 * Everything that can be wrong with one paper.yaml, once it has been read. Touches no files, so tests can hand it an object.
 * `data` is null when the file does not have the shape of a paper at all; otherwise it may still come with errors.
 */
export function checkPaper(
  raw: unknown,
  visuals: Readonly<Record<string, string>>,
  lessonIds: ReadonlySet<string>,
): { data: PaperFile | null; problems: Problem[] } {
  const parsed = paperSchema.safeParse(raw);
  if (!parsed.success) return { data: null, problems: schemaProblems(parsed.error) };
  const data = parsed.data;
  const problems: Problem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', message });
  const warn = (message: string): void => void problems.push({ level: 'warning', message });

  const all = paperBlocks(data);
  const steps = toPaperSteps({ ...data, id: '', dir: '' });
  const screens = steps.length;
  if (data.watch && !steps.some((s) => !s.optional && s.fig?.name === data.watch?.visual))
    error('watch.visual: choose a figure on the main path');
  if (screens > MAX_PAPER_STEPS)
    error(`this paper has ${screens} screens; ${MAX_PAPER_STEPS} is the most the pager can mark on a phone. Shorten a section`);
  for (const b of all) {
    if (b.type === 'recap' || b.type === 'quiz') error(`a paper cannot hold a ${b.type} block`);
    if (b.type === 'visual' && !visuals[b.name]) error(`visual "${b.name}" is not defined in any visuals.ts`);
  }
  for (const k of SECTIONS) if (!data[k].length) error(`${k}: this part is empty; every paper has all six parts`);
  if (!visualsIn([...data.idea, ...data.works]).length)
    error('idea, works: a paper needs at least one visual in "The idea" or "See it work"');
  for (const n of data.needs) if (!lessonIds.has(n)) error(`needs: there is no lesson "${n}"`);

  // sources: every [[name]] is defined, every source is used, and no number about the paper goes without one
  const strings: [string, string][] = [
    ['lead', data.lead],
    ['takeaway', data.takeaway],
    ['check.question', data.check.question],
    ['check.why', data.check.why],
    ...data.check.options.map((o): [string, string] => ['check.options', o]),
    ...all.flatMap((b): [string, string][] =>
      b.type === 'text' || b.type === 'heading'
        ? [[b.type, b.md]]
        : b.type === 'list'
          ? b.items.map((i): [string, string] => ['list', i])
          : [],
    ),
  ];
  const cited = new Set<string>();
  for (const [where, md] of strings) {
    const marks = [...md.matchAll(/\[\[([^\]]*)\]\]/g)].map((m) => m[1]);
    for (const m of marks) {
      if (m === 'ours') continue;
      if (!data.sources[m]) error(`${where}: [[${m}]] is not listed under sources ("${md.slice(0, 50)}...")`);
      cited.add(m);
    }
    // {{params}} and friends are numbers of our own model and fill themselves in; markup is not a number
    const bare = md.replace(/\{\{[^}]*\}\}|\[\[[^\]]*\]\]|<[^>]*>|\]\([^)]*\)/g, '');
    if (/\d/.test(bare) && !marks.length)
      error(
        `${where}: a number without a source. Point to the paper with [[name]], or write [[ours]] when it is a number of our own model ("${md.slice(0, 60)}...")`,
      );
  }
  for (const k of Object.keys(data.sources)) {
    if (k === 'ours') error('sources.ours: "ours" is reserved for numbers of our own model');
    else if (!cited.has(k)) warn(`sources.${k} is never used: point to it with [[${k}]] or remove it`);
  }
  return { data, problems };
}

/** What can be wrong with papers.yaml once it has the right shape, given the written papers and the lessons. */
export function checkPapersPage(data: PapersFile, papers: readonly Pick<PaperFile, 'paper'>[], lessonIds: ReadonlySet<string>): Problem[] {
  const problems: Problem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', message });
  data.planned.forEach((x, i) => {
    if (!lessonIds.has(x.lesson)) error(`planned.${i}.lesson: there is no lesson "${x.lesson}"`);
    if (papers.some((p) => p.paper.url === x.url)) error(`planned.${i}: this paper is written: remove it from planned`);
  });
  return problems;
}

export function loadCourse(root: string): LoadResult {
  const issues: Issue[] = [];
  const files: string[] = [];
  const rel = (p: string): string => relative(root, p).replace(/\\/g, '/');
  const error = (file: string, message: string): void => void issues.push({ level: 'error', file: rel(file), message });
  const warn = (file: string, message: string): void => void issues.push({ level: 'warning', file: rel(file), message });

  /** Read one YAML file. Returns undefined (and records why) when there is nothing to read. */
  function readYaml(file: string): unknown {
    files.push(file);
    if (!existsSync(file)) {
      error(file, 'file is missing');
      return undefined;
    }
    try {
      // an empty file parses to null, which a schema then rejects in words
      return parseYaml(readFileSync(file, 'utf8')) ?? null;
    } catch (e) {
      error(file, e instanceof YAMLParseError ? `YAML syntax: ${e.message}` : String(e));
      return undefined;
    }
  }

  /** Read one YAML file and check it against a schema. Returns null (and records why) when it is not usable. */
  function read<S extends z.ZodType>(file: string, schema: S): z.output<S> | null {
    const raw = readYaml(file);
    if (raw === undefined) return null;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      for (const p of schemaProblems(parsed.error)) error(file, p.message);
      return null;
    }
    return parsed.data;
  }

  function readMaths(dir: string): Topic[] | undefined {
    const file = join(dir, 'maths.json');
    if (!existsSync(file)) return undefined;
    files.push(file);
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Topic[];
    } catch (e) {
      error(file, String(e));
      return undefined;
    }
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
  const dirsIn = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir).filter((d) => statSync(join(dir, d)).isDirectory()) : []);
  scan('home', join(contentDir, 'home', 'visuals.ts'));
  const folders = dirsIn(lessonsDir);
  for (const d of folders) scan(`lessons/${d}`, join(lessonsDir, d, 'visuals.ts'));
  const papersDir = join(contentDir, 'papers');
  const paperFolders = dirsIn(papersDir);
  for (const d of paperFolders) scan(`papers/${d}`, join(papersDir, d, 'visuals.ts'));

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
        const conceptFile = join(dir, 'concept.yaml');
        const concept = existsSync(conceptFile) ? (read(conceptFile, conceptSchema) ?? undefined) : undefined;
        const maths = readMaths(dir);
        lessons.push({ ...data, concept, maths, hasMaths: !!maths, focus, id, n: lessons.length + 1, part: pi, dir: rel(dir) });
      }
    });
    for (const d of folders) {
      if (!listed.has(d))
        warn(join(lessonsDir, d), `folder is not listed in content/course.yaml, so this lesson is not part of the course`);
    }
    for (const p of checkTracks(meta)) error(courseFile, p.message);
    const ids = new Set(lessons.map((l) => l.id));
    const earlier = new Set<string>();
    for (const l of lessons) {
      for (const p of checkLesson(l, { meta, lessons }, earlier)) error(join(root, l.dir, 'lesson.yaml'), p.message);
      earlier.add(l.id);
      for (const b of [...l.body, ...l.more.flatMap((m) => m.body)]) {
        if (b.type === 'quiz' && b.quiz.completes && !ids.has(b.quiz.completes))
          error(join(root, l.dir, 'lesson.yaml'), `quiz.completes: there is no lesson "${b.quiz.completes}"`);
      }
    }
    for (const r of RESERVED) if (ids.has(r)) error(courseFile, `"${r}" is used by the site as an address and cannot be a lesson id`);
  }

  // papers: every folder in content/papers/ is one, so adding a paper never touches a shared file
  const papersPage = existsSync(papersDir) ? read(join(papersDir, 'papers.yaml'), papersSchema) : null;
  const papers: Paper[] = [];
  const lessonIds = new Set(lessons.map((l) => l.id));
  for (const id of paperFolders) {
    const file = join(papersDir, id, 'paper.yaml');
    if (!/^[a-z][a-z0-9-]*$/.test(id) || RESERVED.includes(id)) {
      error(file, `"${id}" cannot be a paper id: use lowercase letters, digits and dashes, starting with a letter`);
      continue;
    }
    const raw = readYaml(file);
    if (raw === undefined) continue;
    const { data, problems } = checkPaper(raw, visuals, lessonIds);
    for (const p of problems) (p.level === 'error' ? error : warn)(file, p.message);
    if (!data) continue;
    papers.push({ ...data, id, maths: readMaths(join(papersDir, id)), dir: rel(join(papersDir, id)) });
  }
  papers.sort((a, b) => a.paper.year - b.paper.year || a.title.localeCompare(b.title));
  if (papersPage) {
    for (const p of checkPapersPage(papersPage, papers, lessonIds)) error(join(papersDir, 'papers.yaml'), p.message);
    papersPage.planned.sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  }
  if (paperFolders.length && !papersPage) error(join(papersDir, 'papers.yaml'), 'needed as soon as there is a paper: title, heading, lead');

  // links between pages are written "#lesson-id", "#papers" or "#papers/<id>": they must lead somewhere
  const paperIds = new Set(papers.map((p) => p.id));
  const checkLinks = (file: string, blocks: readonly Block[], more: readonly string[]): void => {
    const md = [...more, ...blocks.flatMap((b) => (b.type === 'text' || b.type === 'heading' ? [b.md] : b.type === 'list' ? b.items : []))];
    for (const m of md.join('\n').matchAll(/\]\(#([^)]*)\)/g)) {
      const [name, sub] = m[1].split('/');
      const ok = name === 'home' || (name === 'papers' ? !sub || paperIds.has(sub) : lessonIds.has(name));
      if (!ok) error(file, `link (#${m[1]}) leads nowhere: there is no such lesson or paper`);
    }
  };
  for (const l of lessons) checkLinks(join(root, l.dir, 'lesson.yaml'), blocksOf(l), [l.lead]);
  for (const p of papers) checkLinks(join(root, p.dir, 'paper.yaml'), paperBlocks(p), [p.lead]);
  if (home && !visuals[home.demo.visual])
    error(join(contentDir, 'home', 'home.yaml'), `demo.visual: "${home.demo.visual}" is not defined in any visuals.ts`);

  // visuals that no page uses
  if (meta && home) {
    const used = new Set<string>([home.demo.visual]);
    for (const l of lessons) for (const v of visualsIn(blocksOf(l))) used.add(v.name);
    for (const p of papers) for (const v of visualsIn(paperBlocks(p))) used.add(v.name);
    for (const [name, owner] of Object.entries(visuals)) {
      if (!used.has(name)) warn(join(contentDir, owner, 'visuals.ts'), `visual "${name}" is defined but not used by any page`);
    }
  }

  const failed = issues.some((i) => i.level === 'error') || !meta || !home;
  const vars: Record<string, string> = {
    lessons: String(lessons.length),
    // the lessons after the first track
    more_lessons: String(meta ? lessons.filter((l) => trackOf(meta, l.part) !== trackOf(meta, 0)).length : 0),
    papers: String(papers.length),
    parts: String(meta?.parts.length ?? 0),
    params: num(new LM.Model(1).n),
    vocab: String(LM.V),
    sentences: num(LM.library().length),
    context: String(LM.T),
    width: String(LM.D),
    heads: String(LM.NH),
    headwidth: String(LM.DH),
    switches: String(LM.HID),
  };
  return { course: failed ? null : { meta: meta!, home: home!, lessons, papersPage, papers, visuals, vars }, issues, files };
}

/** One line per issue, ready for the terminal. */
export function formatIssues(issues: readonly Issue[]): string {
  return issues.map((i) => `${i.level === 'error' ? 'error  ' : 'warning'}  ${i.file}\n         ${i.message}`).join('\n');
}
