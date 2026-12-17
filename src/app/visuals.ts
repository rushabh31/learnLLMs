/**
 * Finds the visuals on a page and mounts them. Each lesson's visuals live in its own file
 * (content/lessons/<id>/visuals.ts) and are downloaded the first time that lesson is opened.
 */
import { $$ } from '../ui/dom';
import type { VisualContext, VisualSet } from '../visuals/define';

const loaders = import.meta.glob<{ default: VisualSet }>('/content/**/visuals.ts');

/** Problems found while mounting, for the browser tests to read. */
export const visualErrors: string[] = [];
(window as Window & { __visualErrors?: string[] }).__visualErrors = visualErrors;

function fail(host: HTMLElement, name: string, err: unknown): void {
  host.classList.add('fig', 'fig-failed');
  host.textContent = 'This visual could not load.';
  visualErrors.push(`${name}: ${err}`);
}

/**
 * Mount the visuals of `step` that are on screen and not built yet. Called after every step change and face flip,
 * so a figure is built the moment it first appears. `data-ready` is set once nothing on screen is still loading.
 */
export async function mountVisuals(step: HTMLElement, done: (lessonId: string) => void): Promise<void> {
  const lesson = step.closest<HTMLElement>('.view')!.dataset.key!;
  const concept = step.querySelector<HTMLElement>('[data-concept-visual]:empty');
  if (concept) {
    try {
      await import('../visuals/concept');
    } catch (err) {
      fail(concept, 'lesson introduction', err);
    }
  }
  const hosts = $$('[data-fig]:not([data-on])', step);
  await Promise.all(
    hosts.map(async (host) => {
      if (!host.offsetParent) return;
      delete step.dataset.ready;
      host.dataset.on = 'wait';
      const name = host.dataset.fig!;
      try {
        // the folder under content/ whose visuals.ts builds it, written into the page at build time
        const src = host.dataset.src!;
        const [, { default: figures }] = await Promise.all([
          src.startsWith('lessons/') && import('../styles/lesson-figures.css'),
          loaders[`/content/${src}/visuals.ts`](),
        ]);
        if (host.offsetParent === null) {
          // the learner moved on while the code was downloading; build it when they come back
          delete host.dataset.on;
          return;
        }
        const ctx: VisualContext = {
          props: host.dataset.props ? (JSON.parse(host.dataset.props) as Record<string, unknown>) : {},
          lesson,
          done,
        };
        await figures[name](host, ctx);
      } catch (err) {
        fail(host, name, err);
      }
      host.dataset.on = '1';
    }),
  );
  if (step.querySelector('[data-on="wait"]')) return;
  step.dataset.ready = '1';
}
