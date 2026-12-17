/**
 * The storyboard of a paper explainer: one large drawing the reader steps through, beat by beat.
 *
 * It fills `f.body` with a title, a stage, a place for extra controls and a Back / Next row. The paper only
 * draws each beat into the stage. For a finished example, read `content/papers/word2vec/visuals.ts`.
 *
 * - `draw` also runs once before `story()` returns, and again on a depth change, even while the figure is on a
 *   hidden screen. So it uses its arguments (not the returned object) and never measures the layout.
 * - Animate only when `i === from + 1`, with `UI.tween(stage, ...)`. A redraw has `from === i`.
 * - `beats` is read on every draw, so a getter can give the deeper depths more beats.
 * - The caption is set before `draw` runs, so a `draw` that needs another caption can call `f.say` itself.
 * - The stage is `role="img"`: put no controls in it. Controls for Closer and In full go in `extra`, inside an
 *   element with the class `depth-closer` or `depth-full`.
 */
import { h, UI, type DepthCopy, type Fig } from '@/ui';

export interface Beat {
  /** At most 28 characters. Shown above the drawing. */
  title: string;
  /** One sentence: what changed and why it matters. Trusted HTML, same as `Fig.say`. */
  say: string | DepthCopy;
}

export interface StoryOptions {
  /** Accessible name of the drawing, for example "One round of the guessing game". */
  label: string;
  beats: readonly Beat[];
  /** Draw beat `i` into the empty stage. `from` is the beat shown before (-1 on the first draw). */
  draw(stage: HTMLElement, i: number, from: number): void;
}

export interface Story {
  readonly at: number;
  go(i: number): void;
  /** Extra controls for Closer and In full go here; it is empty and takes no room at Idea. */
  readonly extra: HTMLElement;
}

/** How deep the reader is reading: 1 Idea, 2 Closer, 3 In full. */
export const depth = (): number => Number(document.documentElement.dataset.depth ?? 1);

export function story(f: Fig, o: StoryOptions): Story {
  let at = -1;
  const count = h('span');
  const name = h('b');
  const stage = h('div.story-stage', { role: 'img' });
  const extra = h('div.story-extra');

  function go(i: number): void {
    const from = at;
    const { beats } = o;
    at = UI.clamp(i, 0, beats.length - 1);
    const beat = beats[at];
    count.textContent = `${at + 1} of ${beats.length} · `;
    name.textContent = beat.title;
    stage.setAttribute('aria-label', `${o.label}: ${beat.title}`);
    back.disabled = at === 0;
    next.textContent = at === beats.length - 1 ? 'Start again' : 'Next';
    f.say(beat.say);
    stage.replaceChildren();
    o.draw(stage, at, from);
  }
  const press = (pressed: HTMLButtonElement, to: number): void => {
    go(to);
    // a button that has just been disabled drops the focus, so hand it to the other one
    if (pressed.disabled) next.focus();
  };
  const back = UI.btn('Back', () => press(back, at - 1), 'ghost');
  const next = UI.btn('Next', () => press(next, at === o.beats.length - 1 ? 0 : at + 1), 'go');

  f.el.classList.add('story-fig');
  f.body.append(h('div.story-title', count, name), stage, extra, h('div.story-nav', back, next));

  // Only a figure that has left the document stops listening. One on a hidden screen is never rebuilt,
  // so it has to redraw now to be right when the reader comes back to it.
  const redraw = (): void => {
    if (!stage.isConnected) return window.removeEventListener('learn-depth', redraw);
    go(at);
  };
  window.addEventListener('learn-depth', redraw);
  go(0);

  return {
    get at() {
      return at;
    },
    go,
    extra,
  };
}
