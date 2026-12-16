/**
 * How deep Continue walks: 1 Idea, 2 Closer, 3 In full. Chosen with the button in the pager and kept on this
 * device, like the light or dark choice. Every step carries its own level as data-level.
 */
import { $, $$ } from '../ui/dom';

const KEY = 'llm-depth';
let level = 1;
let first = false;
try {
  const saved = localStorage.getItem(KEY);
  first = saved === null;
  if (saved === '2' || saved === '3') level = Number(saved);
} catch {
  /* storage may be switched off; the choice then lasts for this visit only */
}

export const depth = (): number => level;

function save(): void {
  try {
    localStorage.setItem(KEY, String(level));
  } catch {
    /* fine */
  }
}

/** Wire the pager button and its popover, on pages that have them. `changed` gets the name of the new depth. */
export function wireDepth(changed: (name: string) => void): void {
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
  if (first) {
    // the hint plays on the first page with a pager this reader opens, and never again
    btn.classList.add('fresh');
    btn.addEventListener('click', () => btn.classList.remove('fresh'), { once: true });
    save();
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
      level = k + 1;
      save();
      pop.hidePopover();
      changed(paint());
    }),
  );
}
