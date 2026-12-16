/** Which lessons are done. Kept on this device only, in localStorage. */

const KEY = 'llmj2';

interface Saved {
  done: Record<string, 1>;
  last: string;
  /** the step each lesson was left on */
  step: Record<string, number>;
}

const state: Saved = { done: {}, last: '', step: {} };

try {
  const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  if (raw && typeof raw === 'object' && 'done' in raw && raw.done && typeof raw.done === 'object') {
    state.done = raw.done as Record<string, 1>;
    state.last = 'last' in raw && typeof raw.last === 'string' ? raw.last : '';
    if ('step' in raw && raw.step && typeof raw.step === 'object') state.step = raw.step as Record<string, number>;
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

export function visit(id: string, step: number): void {
  state.last = id;
  state.step[id] = step;
  save();
}

/** The step to resume a lesson at, counted from 1. */
export const stepOf = (id: string): number => Number(state.step[id]) || 1;
