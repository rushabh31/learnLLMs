import { h } from '@/ui';

type Labels = readonly [idea: string, closer: string, full: string];
const labels = new WeakMap<Element, Labels>();

function paint(node: Element): void {
  const copy = labels.get(node);
  if (!copy) return;
  const level = document.documentElement.dataset.depth;
  node.textContent = copy[level === '3' ? 2 : level === '2' ? 1 : 0];
}

/** Update a plot, token or result label without running its experiment again. */
export function labelDepth<T extends Element>(node: T, copy: Labels): T {
  labels.set(node, copy);
  node.setAttribute('data-depth-label', '');
  paint(node);
  return node;
}

/** Put a compact measurement directly under its drawing. */
export function measureDepth(parent: HTMLElement, copy: Labels): void {
  const node = parent.querySelector(':scope > .measure-depth') ?? parent.appendChild(h('p.note.measure-depth'));
  labelDepth(node, copy);
}

globalThis.window?.addEventListener('learn-depth', () => {
  document.querySelectorAll('[data-depth-label]').forEach(paint);
});
