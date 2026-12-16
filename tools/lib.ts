/** Small helpers shared by the content tools (new-lesson, new-visual, remove-lesson). */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMap, isSeq, parseDocument, type Document, type YAMLMap, type YAMLSeq } from 'yaml';

export const ROOT = process.cwd();
export const COURSE = join(ROOT, 'content/course.yaml');
export const lessonDir = (id: string): string => join(ROOT, 'content/lessons', id);
export const testFile = (id: string): string => join(ROOT, 'tests/unit/lessons', `${id}.test.ts`);

export function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Split `a b --key value --flag` into positional words and named options. */
export function args(argv = process.argv.slice(2)): { words: string[]; opt: Record<string, string> } {
  const words: string[] = [];
  const opt: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        opt[a.slice(2)] = next;
        i++;
      } else opt[a.slice(2)] = 'true';
    } else words.push(a);
  }
  return { words, opt };
}

export const validId = (id: string): boolean => /^[a-z][a-z0-9-]*$/.test(id);

/** course.yaml as an editable document. Comments and order are kept when it is written back. */
export function readCourse(): { doc: Document; parts: YAMLMap[] } {
  if (!existsSync(COURSE)) fail('content/course.yaml is missing. Run this from the project root.');
  const doc = parseDocument(readFileSync(COURSE, 'utf8'));
  const parts = doc.get('parts');
  if (!isSeq(parts)) fail('content/course.yaml has no "parts" list.');
  return { doc, parts: parts.items.filter(isMap) };
}

export function lessonsOf(part: YAMLMap): YAMLSeq {
  const l = part.get('lessons');
  if (!isSeq(l)) fail('A part in content/course.yaml has no "lessons" list.');
  return l;
}

/** [part index, position in the part] of a lesson, or null. */
export function find(parts: YAMLMap[], id: string): [number, number] | null {
  for (let p = 0; p < parts.length; p++) {
    const i = lessonsOf(parts[p]).items.findIndex((x) => String(isMap(x) ? '' : ((x as { value?: unknown }).value ?? x)) === id);
    if (i >= 0) return [p, i];
  }
  return null;
}

export function writeCourse(doc: Document): void {
  writeFileSync(COURSE, doc.toString({ lineWidth: 112 }));
}
