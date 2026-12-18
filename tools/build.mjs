import { execFileSync } from 'node:child_process';
import { mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { env, execPath, platform } from 'node:process';

// Keep the course available for local development and its existing CI suite.
// Cloudflare Pages publishes only the reviewed decodeLLMs release.
const release = '4224af345a7d277dce37a80939136d96af79383b';
const repository = 'https://github.com/rushabh31/decodeLLMs.git';

if (env.CF_PAGES === '1') {
  const cwd = mkdtempSync('.library-');
  const options = { cwd, stdio: 'inherit' };
  try {
    execFileSync('git', ['init', '-q'], options);
    execFileSync('git', ['fetch', '--depth=1', '--no-tags', repository, release], options);
    execFileSync('git', ['checkout', '--detach', release], options);
    execFileSync(execPath, ['build.mjs'], options);
    rmSync('dist', { recursive: true, force: true });
    renameSync(join(cwd, 'dist'), 'dist');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
} else {
  execFileSync('npm', ['run', 'build:course'], { stdio: 'inherit', shell: platform === 'win32' });
}
