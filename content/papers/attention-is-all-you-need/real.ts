/* Figures of "Attention Is All You Need" that read our own small model. Every number comes from the engine. */
import * as LM from '@/model/engine';
import { UI, h, s, set, pct, type BarItem, type Loop } from '@/ui';
import type { Visual } from '@/visuals/define';
import { label, model, subjHead } from '@/visuals/shared';
import './real.css';

const CAT = 'the cat sat on the';
const b = (x: string | number): string => '<b>' + x + '</b>';
const num2 = (x: number): string => x.toFixed(2).replace('-', '−');

type State = { head: 0 | 1; r: number; all: boolean };

export const direct: Visual = (host) => {
  const f = UI.fig(host, { do: 'Tap a word to see where it looks, or show every look', tag: 'real' });
  const ids = LM.context(CAT);
  const fw = model().forward(ids);
  const ws = ids.map(label);
  const sh = subjHead();
  const last = fw.T - 1;
  const cat = ws.indexOf('cat');
  const st: State = { head: sh, r: last, all: false };

  const looks = ws.flatMap((_, r) =>
    ws.slice(0, r).map((_w, i) => {
      const xr = 100 * r + 50;
      const xi = 100 * i + 50;
      return { r, i, now: -1, el: s('path', { opacity: 0, d: `M${xr} 120 Q${(xr + xi) / 2} ${120 - 28 * (r - i)} ${xi} 120` }) };
    }),
  );
  const svg = s(
    'svg',
    { class: 'looks', viewBox: '0 0 600 120', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    looks.map((l) => l.el),
  );
  const tk = h('div');

  let glide: Loop | null = null;
  const curves = (): void => {
    glide?.stop();
    // a look that is not shown has share -1, so it can fade out
    const moves = looks.map((l) => ({ l, from: l.now, to: st.all || l.r === st.r ? fw.att[st.head][l.r][l.i] : -1 }));
    const draw = (t: number): void =>
      moves.forEach(({ l, from, to }) => {
        l.now = from + (to - from) * t;
        const share = Math.max(0, l.now);
        l.el.style.strokeWidth = (1 + 9 * share).toFixed(2) + 'px';
        l.el.style.opacity = ((0.2 + 0.8 * share) * Math.min(1, l.now + 1)).toFixed(3);
      });
    glide = UI.tween(host, 250, draw);
  };

  const sentence = (): string => {
    if (st.all)
      return `All ${b(fw.T)} places look back in the same step, and no look waits for another. That is what lets this design use many machines at once.`;
    if (st.r === 0) return 'The start marker comes first, so it has only itself to look at.';
    const A = fw.att[st.head][st.r];
    let most = 0;
    for (let i = 1; i <= st.r; i++) if (A[i] > A[most]) most = i;
    if (st.r === last && st.head === sh) {
      const back = ['', 'one word', 'two words', 'three words', 'four words'][last - cat];
      return `From the last ${b('the')}, this head looks straight at ${b('cat')} with ${b(pct(A[cat]))} of its attention. Nothing is passed along. It is one step, ${back} back.`;
    }
    if (st.r === last)
      return `The other head looks at the same words in the same step and shares its attention out: ${b(pct(A[most]))} on ${b(ws[most])} at most. Each head is free to care about something else.`;
    return `${b(ws[st.r])} looks mostly at ${most === st.r ? 'itself' : b(ws[most])} (${b(pct(A[most]))}). It can look at any word before it, in one step.`;
  };

  const draw = (): void => {
    const A = fw.att[st.head][st.r];
    const focused = Array.from(tk.querySelectorAll('.tok')).indexOf(document.activeElement as Element);
    set(
      tk,
      UI.toks(ws, {
        sel: st.all ? null : st.r,
        dimFrom: st.all ? null : st.r + 1,
        attn: st.all ? undefined : ws.map((_, i) => (i <= st.r ? A[i] : null)),
        sub: ws.map((_, i) => (!st.all && i <= st.r ? pct(A[i]) : '')),
        on: (i) => {
          st.r = i;
          st.all = false;
          draw();
        },
      }),
    );
    // the tiles are rebuilt, so a keyboard reader keeps their place
    if (focused >= 0) tk.querySelectorAll<HTMLElement>('.tok')[focused].focus();
    every.textContent = st.all ? 'One word at a time' : 'Every look at once';
    curves();
    f.say(sentence());
  };

  const every = UI.btn(
    '',
    () => {
      st.all = !st.all;
      if (!st.all) st.r = last;
      draw();
    },
    'ghost',
  );
  const heads = UI.seg<0 | 1>(
    [
      [sh, 'Animal head'],
      [sh === 0 ? 1 : 0, 'Other head'],
    ],
    st.head,
    (v) => {
      st.head = v;
      draw();
    },
    { label: 'Which head' },
  );
  UI.add(f.body, [svg, tk]);
  UI.add(f.side, [h('div.stack', h('div', heads), h('div', every))]);
  draw();
};

// A fixed cycle, so tests are stable. tests/unit/paper-aiayn.test.ts repeats it and checks each top word.
const ORDERS = [CAT, 'sat the on cat the', 'the on sat cat the', 'cat the sat on the'];

export const order: Visual = (host) => {
  const f = UI.fig(host, { do: 'Wipe the position stamps, then shuffle the words', tag: 'real' });
  const on = model();
  const off = model().clone();
  off.w.fill(0, off.off.P, off.off.P + off.sz.P);
  let stamps: 'on' | 'off' = 'on';
  let k = 0;
  const tk = h('div');
  const bars = UI.bars(f.side, { lw: '4.2em' });

  const draw = (): void => {
    const words = ORDERS[k].split(' ');
    set(tk, UI.toks(words, { blank: '?' }));
    const p = (stamps === 'on' ? on : off).next(words);
    const top = LM.top(p, 1)[0];
    bars.set(UI.topItems(p, 5, 'mat'));
    f.say(
      stamps === 'on'
        ? k === 0
          ? `With its stamps, our model reads the words in order and answers ${b(top.w)}, at ${b(pct(top.p))}.`
          : `Same five words, new order, new answer: ${b(top.w)} leads at ${b(pct(top.p))}. The stamps are how the model knows the order changed.`
        : k === 0
          ? `Stamps wiped. The model still sees which words are here, but not where they stand. ${b('mat')} falls to ${b(pct(p[LM.id.mat]))}.`
          : 'Without stamps, each of these orders gives exactly these bars. To the model they are all the same sentence. This is the gap the paper’s stamps fill.',
    );
  };

  const seg = UI.seg<'on' | 'off'>(
    [
      ['on', 'On'],
      ['off', 'Wiped'],
    ],
    stamps,
    (v) => {
      stamps = v;
      draw();
    },
    { label: 'Position stamps' },
  );
  const shuffle = UI.btn(
    'Shuffle',
    () => {
      k = (k + 1) % ORDERS.length;
      draw();
      UI.pulse(tk);
    },
    'ghost',
  );
  UI.add(f.body, [tk, h('div.note.mt', { 'aria-hidden': 'true' }, 'Position stamps'), h('div.row', seg, shuffle)]);
  draw();
};

export const eq1: Visual = (host) => {
  const f = UI.fig(host, { do: 'Step through the equation, one piece at a time', tag: 'real' });
  const ids = LM.context(CAT);
  const fw = model().forward(ids);
  const ws = ids.map(label);
  const a = subjHead();
  const t = fw.T - 1;
  const cat = ws.indexOf('cat');
  const scaled = Array.from(fw.sc[a][t].subarray(0, t + 1));
  const raw = scaled.map((x) => x * Math.sqrt(LM.DH));
  const share = fw.att[a][t];
  const maxRaw = Math.max(...raw);

  const eq = h('div.formula');
  const bx = h('div');
  const bars = UI.bars(bx, { lw: '3.4em' });
  const slice = (x: Float64Array): Float64Array => x.subarray(a * LM.DH, (a + 1) * LM.DH);
  const v = slice(fw.v[cat]);
  const z = slice(fw.z[t]);
  const max = Math.max(...v.map(Math.abs), ...z.map(Math.abs));
  const lists = h('div.stack', UI.vrow('cat hands over', UI.vec(v, 'v', { max })), UI.vrow('the reader receives', UI.vec(z, 'z', { max })));
  const rows = (len: readonly number[], text: (i: number) => string | null): BarItem[] =>
    ws.map((w, i) => ({ t: w, p: Math.max(0, len[i]), v: text(i), cls: i === cat ? 'hot' : '' }));

  const draw = (k: number): void => {
    const piece = (i: number, html: string): string => (i === k ? '<b>' + html + '</b>' : html);
    eq.innerHTML = `${piece(2, 'softmax')}( ${piece(0, 'Q · K<sup>T</sup>')} ${piece(1, '/ √d<sub>k</sub>')} ) ${piece(3, '· V')}`;
    bx.hidden = k === 3;
    lists.hidden = k !== 3;
    if (k === 0)
      bars.set(
        rows(raw, (i) => num2(raw[i])),
        { max: maxRaw },
      );
    // same scale as the raw scores, so the bars visibly shrink
    if (k === 1)
      bars.set(
        rows(scaled, (i) => num2(scaled[i])),
        { max: maxRaw },
      );
    if (k === 2) bars.set(rows(Array.from(share), () => null));
    f.say(
      [
        `The question of the last ${b('the')} is multiplied with every word’s label. ${b('cat')} scores ${b(num2(raw[cat]))}, far above the rest.`,
        `Every score is divided by √${b(LM.DH)}, which is about ${b(num2(Math.sqrt(LM.DH)))}. The score for cat becomes ${b(num2(scaled[cat]))}. The order stays the same.`,
        `Softmax turns the scores into shares of one whole. ${b('cat')} gets ${b(pct(share[cat]))}.`,
        `The reader receives a blend of every word’s list, by those shares. With ${b(pct(share[cat]))} on cat, it is almost exactly cat’s list.`,
      ][k],
    );
  };

  const seg = UI.seg(
    [
      [0, 'Q · Kᵀ'],
      [1, '÷ √dₖ'],
      [2, 'softmax'],
      [3, '· V'],
    ],
    0,
    draw,
    { label: 'Piece of the equation' },
  );
  UI.add(f.body, [eq, h('div.mt', seg)]);
  UI.add(f.side, [bx, lists]);
  draw(0);
};
