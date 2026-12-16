/**
 * Finds the visuals on a page and mounts them. Each lesson's visuals live in its own file
 * (content/lessons/<id>/visuals.ts) and are downloaded the first time that lesson is opened.
 */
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
    const loader = loaders[`/content/${owner}/visuals.ts`];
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

/**
 * Mount the visuals of `step` that are on screen and not built yet. Called after every step change and face flip,
 * so a figure is built the moment it first appears. `data-ready` is set once nothing on screen is still loading.
 */
export async function mountVisuals(step: HTMLElement, done: (lessonId: string) => void): Promise<void> {
  const view = step.closest<HTMLElement>('.view');
  const concept = step.querySelector<HTMLElement>('[data-concept-visual]:empty');
  if (concept) {
    try {
      await import('../visuals/concept');
    } catch (err) {
      fail(concept, 'lesson introduction', err);
    }
  }
  const hosts = $$('[data-fig]', step).filter((host) => !host.dataset.on && host.offsetParent !== null);
  if (hosts.length) delete step.dataset.ready;
  await Promise.all(
    hosts.map(async (host) => {
      host.dataset.on = 'wait';
      const name = host.dataset.fig ?? '';
      try {
        // the folder under content/ whose visuals.ts builds it, written into the page at build time
        const owner = host.dataset.src;
        if (!owner) throw new Error('no visual called ' + name);
        const build = (await load(owner))[name];
        if (!build) throw new Error(`content/${owner}/visuals.ts does not define ${name}`);
        if (host.offsetParent === null) {
          // the learner moved on while the code was downloading; build it when they come back
          delete host.dataset.on;
          return;
        }
        host.dataset.on = '1';
        const ctx: VisualContext = {
          props: host.dataset.props ? (JSON.parse(host.dataset.props) as Record<string, unknown>) : {},
          lesson: view?.dataset.key ?? '',
          done,
        };
        build(host, ctx);
      } catch (err) {
        host.dataset.on = '1';
        fail(host, name, err);
      }
    }),
  );
  if ($$('[data-fig][data-on="wait"]', step).length) return;
  step.dataset.ready = '1';
  if (view) view.dataset.ready = '1';
}
