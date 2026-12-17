/**
 * npm run check:size
 * Reads dist/ after `npm run build` and fails when a page, the script or the stylesheet has grown past its limit.
 * Sizes are gzipped, in the same kB Vite prints (1,000 bytes).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const gzipped = (data: string | Buffer): number => gzipSync(data).length;

// self-check: a measure that returns 0, or the raw length, would let every limit pass or fail for no reason
const probe = gzipped('a'.repeat(10_000));
if (probe < 20 || probe > 100) {
  console.error(`The gzip measure is broken: 10,000 letters "a" measured ${probe} bytes, expected about 46.`);
  process.exit(1);
}

const dist = 'dist';
const read = (file: string): Buffer => readFileSync(join(dist, file));
let failed = 0;
const report = (ok: boolean, line: string): void => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${line}`);
  if (!ok) failed++;
};
const limit = (what: string, file: string, maxKb: number): void => {
  const bytes = gzipped(read(file));
  const over = bytes > maxKb * 1000;
  report(!over, `${what} (${file}): ${(bytes / 1000).toFixed(1)} kB gzipped, ${over ? 'over the limit of' : 'limit'} ${maxKb} kB`);
};

let files: string[];
try {
  files = readdirSync(dist, { recursive: true, encoding: 'utf8' });
} catch {
  console.error('There is no dist/ folder. Run `npm run build` first.');
  process.exit(1);
}

for (const page of files.filter((f) => /(^|[/\\])index\.html$/.test(f)).sort()) limit('page', page, 14);
limit('start page', 'index.html', 5);

const frame = read('index.html').toString();
const script = /<script type="module"[^>]*\ssrc="\.\/([^"]+)"/.exec(frame)?.[1];
const styles = /<link rel="stylesheet"[^>]*\shref="\.\/([^"]+)"/.exec(frame)?.[1];

if (script) limit('entry script', script, 9);
else report(false, 'entry script: dist/index.html has no <script type="module" src="./...">');

if (styles) {
  limit('stylesheet', styles, 18);
  report(
    /decodeLLMs wordmark[^}]*data:font\/woff2/.test(read(styles).toString()),
    'wordmark font: inlined in the stylesheet as a data:font/woff2 address (see src/fonts/README.md)',
  );
} else report(false, 'stylesheet: dist/index.html has no <link rel="stylesheet" href="./...">');

// a lesson's (or a paper's) own code and styles, downloaded when its first figure is shown
for (const [what, re, maxKb] of [
  ['figure code', /(^|[/\\])visuals-[^/\\]*\.js$/, 12],
  ['figure styles', /(^|[/\\])visuals-[^/\\]*\.css$/, 2],
] as const)
  for (const f of files.filter((x) => re.test(x)).sort()) limit(what, f, maxKb);

const loose = files.filter((f) => /(^|[/\\])newsreader-italic-wordmark[^/\\]*$/.test(f));
report(
  loose.length === 0,
  loose.length
    ? `wordmark font: emitted as a file (${loose.join(', ')}); it should be inlined. Was assetsInlineLimit lowered?`
    : 'wordmark font: no separate file in dist/assets',
);

if (failed) {
  console.error(
    `\nSize check failed: ${failed} limit${failed === 1 ? '' : 's'} broken. Make the file smaller, or raise the limit in tools/check-size.ts on purpose.`,
  );
  process.exit(1);
}
