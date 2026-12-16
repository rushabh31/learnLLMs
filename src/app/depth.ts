/**
 * How deep Continue walks: 1 Idea, 2 Closer, 3 In full. Chosen with the button in the pager and kept on this
 * device, like the light or dark choice. Every step carries its own level as data-level.
 */
import { $, $$ } from '../ui/dom';

const KEY = 'llm-depth';
function read(storage: 'localStorage' | 'sessionStorage'): string | null {
  try {
    const value = window[storage].getItem(KEY);
    return value === '1' || value === '2' || value === '3' ? value : null;
  } catch {
    return null;
  }
}

const saved = read('localStorage') ?? read('sessionStorage');
let level = Number(saved ?? 1);

export const depth = (): number => level;

function save(): void {
  for (const storage of ['localStorage', 'sessionStorage'] as const) {
    try {
      window[storage].setItem(KEY, String(level));
      return;
    } catch {
      // When persistent storage is blocked, keep the choice across pages in this tab.
    }
  }
}

/** Wire the pager button and its popover, on pages that have them. `changed` gets the name of the new depth. */
export function wireDepth(changed: (name: string) => void): void {
  document.documentElement.dataset.depth = String(level);
  const btn = $('.pg-depth');
  const pop = $('#depth');
  if (!btn || !pop) return;
  const opts = $$('[data-depth]', pop);
  const paint = (): string => {
    const name = $('b', opts[level - 1])?.textContent ?? '';
    btn.dataset.depth = String(level);
    btn.setAttribute('aria-label', `Depth: ${name}`);
    const label = $('span', btn);
    if (label) label.textContent = name;
    opts.forEach((o, k) => {
      o.setAttribute('aria-checked', String(k === level - 1));
      o.tabIndex = k === level - 1 ? 0 : -1;
    });
    return name;
  };
  paint();
  const select = (next: number): void => {
    level = next;
    document.documentElement.dataset.depth = String(level);
    save();
    changed(paint());
    window.dispatchEvent(new Event('learn-depth'));
  };

  const welcome = $<HTMLDialogElement>('#depth-welcome');
  if (saved === null && welcome) {
    const enter = (next: number): void => {
      select(next);
      welcome.close();
      $('.view.on .step.on')?.focus({ preventScroll: true });
    };
    $$('button[data-depth]', welcome).forEach((choice) => choice.addEventListener('click', () => enter(Number(choice.dataset.depth))));
    welcome.addEventListener('cancel', (e) => {
      e.preventDefault();
      enter(1);
    });
    welcome.showModal();
  }

  pop.addEventListener('toggle', (e) => {
    if ((e as ToggleEvent).newState === 'open') opts[level - 1].focus();
  });
  pop.addEventListener('keydown', (e) => {
    const at = opts.indexOf(document.activeElement as HTMLElement);
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (at < 0 || !step) return;
    e.preventDefault();
    opts[(at + step + opts.length) % opts.length].focus();
  });
  opts.forEach((o, k) =>
    o.addEventListener('click', () => {
      select(k + 1);
      pop.hidePopover();
      btn.focus({ preventScroll: true });
    }),
  );
}
