/** Things several lessons' visuals share: the trained model, the running sentence and a few phrases. */
import * as LM from '../model/engine';
import { W } from '../model/weights';
import { UI, h, set, type BarItem, type Choice } from '../ui';

let trained: LM.Model | null = null;

/** The trained model every "Real model" visual reads from. Treat it as read-only; clone() before training. */
export function model(): LM.Model {
  return (trained ??= LM.Model.from(W));
}

/** Who can sit in the running sentence, and what they can do. */
export const SUBJ = ['cat', 'dog', 'bird', 'boy'] as const;
export const VERB = ['sat', 'slept', 'ate'] as const;

/** The running sentence up to the blank: "the cat sat on the" or "the cat ate the". */
export const words = (sub: string, verb: string): string[] =>
  verb === 'ate' ? ['the', sub, 'ate', 'the'] : ['the', sub, verb, 'on', 'the'];

/** Wrap a word in curly quotes. */
export const q = (w: string): string => '“' + w + '”';

/** Token number -> the word shown for it ('start' for the sentence-start marker). */
export const label = (id: number): string => (id === 0 ? 'start' : LM.vocab[id]);

let subjectHead: 0 | 1 | null = null;

/** Which of the two attention heads learned to look at the animal. */
export function subjHead(): 0 | 1 {
  if (subjectHead == null) {
    const f = model().forward(LM.context('the cat sat on the'));
    subjectHead = f.att[1][5][2] > f.att[0][5][2] ? 1 : 0;
  }
  return subjectHead;
}

/** Chips to choose who is sitting. */
export const subjChips = (cur: string, on: (v: string) => void): Choice<string> =>
  UI.chips<string>(SUBJ, cur, on, { label: 'Who is sitting' });

/** The largest number in the embedding rows of the story words, so all strips share one scale. */
export function embMax(): number {
  const M = model();
  let m = 0;
  for (let i = 0; i < 35; i++)
    M.emb(i).forEach((v) => {
      m = Math.max(m, Math.abs(v));
    });
  return m;
}

/** The sentence with a swappable animal and verb, plus live bars. Shared by the start page and lesson 1. */
export function swapper(
  body: HTMLElement,
  onChange?: (w: string[], top: LM.TopItem, before?: number, changed?: readonly [string, string]) => void,
  o: { cls?: string; /** where the bars go; default: under the sentence */ side?: HTMLElement } = {},
): void {
  const M = model();
  let si = 0,
    vi = 0;
  const tk = h('div'),
    bx = h(o.side ? 'div' : 'div.mt2');
  body.appendChild(tk);
  (o.side ?? body).appendChild(bx);
  const bars = UI.bars(bx, { lw: '4.2em' });
  let prev: ArrayLike<number> | undefined;
  const draw = (at?: number, old?: string): void => {
    const w = words(SUBJ[si], VERB[vi]);
    set(
      tk,
      UI.toks(w, {
        blank: '?',
        swap: [1, 2],
        cls: o.cls,
        can: (i) => i === 1 || i === 2,
        on: (i) => {
          if (i === 1) si = (si + 1) % SUBJ.length;
          else vi = (vi + 1) % VERB.length;
          draw(i, w[i]);
        },
      }),
    );
    const p = M.next(w),
      top = LM.top(p, 1)[0];
    const items: BarItem[] = UI.topItems(p, 5, top.w);
    bars.set(items.map((item) => ({ ...item, mark: prev?.[LM.id[item.t]] })));
    if (at != null) {
      const token = tk.querySelectorAll<HTMLElement>('.tok')[at];
      token.focus({ preventScroll: true });
      UI.trace(token);
    }
    onChange?.(w, top, prev?.[LM.id[top.w]], at == null || old == null ? undefined : [old, w[at]]);
    prev = p;
  };
  draw();
}
