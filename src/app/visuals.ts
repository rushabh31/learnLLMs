/**
 * Finds the visuals on a page and mounts them. Each lesson's visuals live in its own file
 * (content/lessons/<id>/visuals.ts) and are downloaded the first time that lesson is opened.
 */
import course from 'virtual:course';
import { $$ } from '../ui/dom';
import type { VisualContext, VisualSet } from '../visuals/define';

const loaders = import.meta.glob<{ default: VisualSet }>('/content/**/visuals.ts');
const loaded = new Map<string, Promise<VisualSet>>();

/** Problems found while mounting, for the browser tests to read. */
export const visualErrors: string[] = [];
(window as Window & { __visualErrors?: string[] }).__visualErrors = visualErrors;

function load(owner: string): Promise<VisualSet> {
  let p = loaded.get(owner);
  if (!p) {
    const path = owner === 'home' ? '/content/home/visuals.ts' : `/content/lessons/${owner}/visuals.ts`;
    const loader = loaders[path];
    p = loader ? loader().then((m) => m.default) : Promise.reject(new Error('no visuals.ts in ' + owner));
    loaded.set(owner, p);
  }
  return p;
}

function fail(host: HTMLElement, name: string, err: unknown): void {
  host.classList.add('fig', 'fig-failed');
  host.textContent = 'This visual could not load. The lesson text around it still makes sense without it.';
  console.error('visual ' + name, err);
  visualErrors.push(name + ': ' + (err instanceof Error ? err.message : String(err)));
}

/** Mount every visual inside `view` that has not been mounted yet. */
export async function mountVisuals(view: HTMLElement, done: (lessonId: string) => void): Promise<void> {
  const hosts = $$('[data-fig]', view).filter((host) => !host.dataset.on);
  await Promise.all(
    hosts.map(async (host) => {
      host.dataset.on = '1';
      const name = host.dataset.fig ?? '';
      try {
        const owner = course.visuals[name];
        if (!owner) throw new Error('no visual called ' + name);
        const build = (await load(owner))[name];
        if (!build) throw new Error(`content/${owner}/visuals.ts does not define ${name}`);
        const ctx: VisualContext = {
          props: host.dataset.props ? (JSON.parse(host.dataset.props) as Record<string, unknown>) : {},
          lesson: view.id,
          done,
        };
        build(host, ctx);
        if (host.hasAttribute('data-wide')) host.classList.add('wide');
      } catch (err) {
        fail(host, name, err);
      }
    }),
  );
  view.dataset.ready = '1';
}
