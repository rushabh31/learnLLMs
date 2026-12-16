/**
 * Vite plugin: reads the YAML content, checks it, and writes one HTML page for the start, for every lesson, for the
 * list of papers and for every paper. index.html is the frame all of them share.
 *
 *   npm run dev    a request for /lessons/tokens/ is answered with index.html, filled in for that page
 *   npm run build  Vite builds index.html once; the finished frame is then filled in once per page and written
 *                  to dist/<page>/index.html, with the addresses of its files climbing to the top of the site
 *
 * The browser code gets a small manifest as the module `virtual:course`.
 * SITE_URL (optional, "https://example.org/") adds the tags that need a full address, and sitemap.xml.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { CONTENT_DIR, formatIssues, loadCourse, type Course } from '../src/content/load';
import { fillPage, manifestOf, renderCourse, type Rendered } from '../src/content/render';

const VIRTUAL = 'virtual:course';
const RESOLVED = '\0' + VIRTUAL;

export function course(): Plugin {
  let root = process.cwd();
  const hasCard = (): boolean => existsSync(resolve(root, 'public/card.png'));
  const siteUrl = (process.env.SITE_URL ?? '').replace(/\/?$/, process.env.SITE_URL ? '/' : '');

  /** the pages as last rendered, for the dev server; emptied when a content file changes */
  let rendered: Rendered | null = null;
  const pages = (): Rendered => (rendered ??= renderCourse(load()));

  function load(): Course {
    const { course, issues } = loadCourse(root);
    const warnings = issues.filter((i) => i.level === 'warning');
    if (warnings.length) console.warn('\n' + formatIssues(warnings) + '\n');
    if (!course) throw new Error('The content has problems:\n\n' + formatIssues(issues.filter((i) => i.level === 'error')) + '\n');
    return course;
  }

  return {
    name: 'course',
    // after Vite has written its own tags into index.html
    enforce: 'post',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      return id === VIRTUAL ? RESOLVED : undefined;
    },
    load(id) {
      if (id !== RESOLVED) return undefined;
      return `export default ${JSON.stringify(manifestOf(load()))};`;
    },

    /* ---------- dev: every page address is answered with the frame, filled in for that page ---------- */

    configureServer(server) {
      const dir = resolve(root, CONTENT_DIR);
      server.watcher.add(dir);
      const onChange = (file: string): void => {
        if (!file.startsWith(dir) || !/\.ya?ml$/.test(file)) return;
        rendered = null;
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('change', onChange);
      server.watcher.on('add', onChange);
      server.watcher.on('unlink', onChange);

      server.middlewares.use((req, _res, next) => {
        // "/lessons/tokens/" and "/lessons/tokens/index.html" are pages; anything else is left to Vite (and may be a 404)
        const path = (req.url ?? '').split(/[?#]/)[0].replace(/index\.html$/, '');
        try {
          if (path !== '/' && pages().pages.some((p) => '/' + p.path === path)) req.url = '/index.html';
        } catch {
          rendered = null; // the content has an error: Vite shows it when the page itself is rendered
        }
        next();
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        // in a build the slots stay empty here; generateBundle fills them once per page
        if (!ctx.server) return html;
        const r = (rendered = renderCourse(load()));
        const path = (ctx.originalUrl ?? '/').split(/[?#]/)[0].replace(/^\/|index\.html$/g, '');
        return fillPage(html, r, r.pages.find((p) => p.path === path) ?? r.pages[0], siteUrl, hasCard());
      },
    },

    /* ---------- build: one file per page ---------- */

    generateBundle(_options, bundle) {
      const frame = bundle['index.html'];
      if (!frame || frame.type !== 'asset') return;
      const shell = String(frame.source);
      const r = renderCourse(load());
      for (const page of r.pages) {
        const html = fillPage(shell, r, page, siteUrl, hasCard());
        if (!page.path) frame.source = html;
        else this.emitFile({ type: 'asset', fileName: page.path + 'index.html', source: html });
      }
      if (siteUrl) {
        const urls = r.pages.map((p) => `  <url><loc>${siteUrl}${p.path}</loc></url>`).join('\n');
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        });
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n` });
      }
    },
  };
}
