/** Everything a visual needs, in one import: `import { UI, h, s, set, pct } from '@/ui';` */
import * as dom from './dom';
import * as parts from './parts';

export * from './dom';
export * from './parts';

/** The same helpers as one object, for code that prefers `UI.toks(...)`. */
export const UI = { ...dom, ...parts };
