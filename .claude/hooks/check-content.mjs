#!/usr/bin/env node
/**
 * Runs after Claude edits a file. If the file is course content (YAML or a visuals.ts under content/),
 * it runs the content check and hands any problem straight back to Claude (exit code 2), so a broken
 * lesson is fixed in the same turn instead of being found at build time.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import process from 'node:process';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const file = input?.tool_input?.file_path;
if (typeof file !== 'string') process.exit(0);
const rel = relative(root, file);
if (!rel.startsWith('content/') || !/\.(ya?ml|ts)$/.test(rel)) process.exit(0);
if (!existsSync(join(root, 'node_modules'))) process.exit(0);

const run = spawnSync('npm', ['run', '-s', 'content:check'], { cwd: root, encoding: 'utf8' });
if (run.status !== 0) {
  process.stderr.write(`The content check failed after editing ${rel}:\n\n${run.stdout}${run.stderr}\nFix this before going on.\n`);
  process.exit(2);
}
