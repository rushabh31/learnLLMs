/**
 * Vite plugin: reads the YAML content, checks it, writes the finished pages into index.html,
 * and gives the browser code a small manifest as the module `virtual:course`.
 * In `npm run dev` it reloads the page whenever a content file changes.
 */
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { CONTENT_DIR, formatIssues, loadCourse, type Course } from '../src/content/load';
import { manifestOf, renderCourse } from '../src/content/render';

const VIRTUAL = 'virtual:course';
const RESOLVED = '\0' + VIRTUAL;

export function course(): Plugin {
  let root = process.cwd();

  function load(): Course {
    const { course, issues } = loadCourse(root);
    const warnings = issues.filter((i) => i.level === 'warning');
    if (warnings.length) console.warn('\n' + formatIssues(warnings) + '\n');
    if (!course) throw new Error('The content has problems:\n\n' + formatIssues(issues.filter((i) => i.level === 'error')) + '\n');
    return course;
  }

  return {
    name: 'course',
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
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const r = renderCourse(load());
        const slots: Record<string, string> = {
          title: r.title,
          description: r.description.replace(/"/g, '&quot;'),
          toc: r.toc,
          segs: r.segs,
          views: r.views,
          'icon:menu': r.icons.menu,
          'icon:sun': r.icons.sun,
          'icon:moon': r.icons.moon,
        };
        return html.replace(/<!--\s*course:([a-z:]+)\s*-->/g, (all, name: string) => slots[name] ?? all);
      },
    },
    configureServer(server) {
      const dir = resolve(root, CONTENT_DIR);
      server.watcher.add(dir);
      const onChange = (file: string): void => {
        if (!file.startsWith(dir) || !/\.ya?ml$/.test(file)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('change', onChange);
      server.watcher.on('add', onChange);
      server.watcher.on('unlink', onChange);
    },
  };
}
