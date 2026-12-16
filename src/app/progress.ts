/** Which lessons are done. Kept on this device only, in localStorage. */

const KEY = 'llmj2';

interface Saved {
  done: Record<string, 1>;
  last: string;
}

const state: Saved = { done: {}, last: '' };

try {
  const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  if (raw && typeof raw === 'object' && 'done' in raw && raw.done && typeof raw.done === 'object') {
    state.done = raw.done as Record<string, 1>;
    state.last = 'last' in raw && typeof raw.last === 'string' ? raw.last : '';
  }
} catch {
  /* storage may be switched off; progress then lasts for this visit only */
}

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* fine */
  }
}

export const isDone = (id: string): boolean => !!state.done[id];

/** Returns true when this call changed something. */
export function markDone(id: string): boolean {
  if (state.done[id]) return false;
  state.done[id] = 1;
  save();
  return true;
}

export function visit(id: string): void {
  state.last = id;
  save();
}
