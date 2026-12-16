import { labelDepth, measureDepth } from '../figure-label';
/* Visuals for the lesson "context" (attention: how a word looks back at earlier words). */
import * as LM from '@/model/engine';
import { UI, h, s, setFigure as set, pct, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import { GPT2_HEADS, looks } from './recipe';
import * as MX from '@/visuals/maths';
import { model, SUBJ, words, label, subjHead, subjChips } from '@/visuals/shared';

type Look = 'off' | 'on';
type Head = 0 | 1;

export default defineVisuals({
  'att-ablate': (host) => {
    const f = UI.fig(host, {
      do: 'Switch looking back off and on. Change the animal each time',
      tag: 'real',
    });
    const M = model();
    let si = 0;
    let look: Look = 'off';
    const tk = h('div');
    const path = s('path', { pathLength: 1 });
    const arc = s('svg', { class: 'arc', 'aria-hidden': 'true' }, path);
    const wrap = h('div.look', tk, arc);
    const bars = UI.bars(f.side, { lw: '4.2em' });

    // the line from the blank back to the animal
    const place = (): void => {
      const t = tk.querySelectorAll<HTMLElement>('.tok');
      const a = t[1],
        b = t[t.length - 2];
      const mid = (e: HTMLElement): number => e.offsetLeft + e.offsetWidth / 2;
      const top = Math.min(a.offsetTop, b.offsetTop);
      path.setAttribute('d', `M${mid(b)} ${b.offsetTop - 3}Q${(mid(a) + mid(b)) / 2} ${top - 30} ${mid(a)} ${a.offsetTop - 3}`);
    };
    new ResizeObserver(place).observe(wrap);
    let drawing: Loop | null = null;

    const draw = (): void => {
      const w = words(SUBJ[si], 'sat');
      set(
        tk,
        UI.toks(w, {
          blank: '?',
          swap: [1],
          can: (i) => i === 1,
          on: () => {
            si = (si + 1) % SUBJ.length;
            draw();
          },
        }),
      );
      place();
      arc.toggleAttribute('hidden', look === 'off');
      const p = M.next(w, look === 'on' ? null : { noAttn: true });
      const top = LM.top(p, 1)[0];
      const other = M.next(w, look === 'on' ? { noAttn: true } : null);
      bars.set(UI.topItems(p, 5, top.w).map((item) => ({ ...item, mark: other[LM.id[item.t]] })));
      measureDepth(f.side, [
        'Next-word chances',
        `Tick: attention ${look === 'on' ? 'off' : 'on'}`,
        `${top.w} · ${pct(other[LM.id[top.w]])} → ${pct(top.p)} · ${((top.p - other[LM.id[top.w]]) * 100).toFixed(2)} pts`,
      ]);
      if (look === 'on') UI.trace(path);
      f.say({
        idea: look === 'on' ? `The last “the” can read back to ${w[1]}.` : 'The last “the” has no attention link to the animal.',
        closer: `${top.w}: ${pct(other[LM.id[top.w]])} with attention ${look === 'on' ? 'off' : 'on'}, ${pct(top.p)} now.`,
        full: `Same prefix and candidate: ${(100 * top.p).toFixed(2)}% − ${(100 * other[LM.id[top.w]]).toFixed(2)}% ≈ ${(100 * (top.p - other[LM.id[top.w]])).toFixed(2)} percentage points.`,
      });
    };

    const lookSeg = UI.seg<Look>(
      [
        ['off', 'Looking back: off'],
        ['on', 'Looking back: on'],
      ],
      look,
      (v) => {
        look = v;
        draw();
        drawing?.stop();
        if (v === 'on') drawing = UI.tween(host, 400, (t) => (path.style.strokeDashoffset = String(1 - t)));
      },
      { label: 'Attention' },
    );
    UI.add(f.body, [wrap, h('div.mt', lookSeg)]);
    draw();
  },

  'att-high': (host) => {
    const f = UI.fig(host, {
      do: 'Tap any word to make it the reader. Yellow shows where it looks',
      tag: 'real',
    });
    const M = model();
    const sh = subjHead();
    const other: Head = sh === 0 ? 1 : 0;
    let sub = 'cat';
    let head: Head = sh;
    let r = 5;
    const tk = h('div');
    const readout = h('div.attn-result');

    const draw = (): void => {
      const ids = LM.context(words(sub, 'sat'));
      const fw = M.forward(ids);
      const A = fw.att[head][r];
      const ws = ids.map(label);
      set(
        tk,
        UI.toks(ws, {
          plain: false,
          sel: r,
          dimFrom: r + 1,
          attn: ws.map((_, i) => (i <= r ? A[i] : null)),
          sub: ws.map((_, i) => (i <= r ? pct(A[i]) : 'later')),
          on: (i) => {
            r = i;
            draw();
          },
          blank: r === 5 ? '?' : undefined,
          blankSub: '',
        }),
      );
      // the word this reader looks at most
      let bi = 0;
      for (let i = 1; i <= r; i++) {
        if (A[i] > A[bi]) bi = i;
      }
      const who = ws[r];
      const most = ws[bi];
      set(
        readout,
        h('span', `${who} · ${r}`),
        h('i', { 'aria-hidden': 'true' }),
        h('span', bi === r ? 'itself' : `${most} · ${bi}`),
        labelDepth(h('b.mono'), [
          pct(A[bi]),
          `${pct(A[bi])} · ${r + 1} eligible`,
          `e^${fw.sc[head][r][bi].toFixed(2)} → ${(A[bi] * 100).toFixed(2)}%`,
        ]),
      );
      UI.trace(readout);
      f.say({
        idea: `${who} at position ${r} looks most at ${bi === r ? 'itself' : most + ' at position ' + bi}.`,
        closer: `Strongest share: ${pct(A[bi])}. Eligible tokens including itself: ${r + 1}.`,
        full: `exp(${fw.sc[head][r][bi].toFixed(3)}) ÷ ${Array.from(fw.sc[head][r])
          .slice(0, r + 1)
          .reduce((n, score) => n + Math.exp(score), 0)
          .toFixed(3)} ≈ ${(A[bi] * 100).toFixed(2)}%.`,
      });
    };

    const chips = subjChips(sub, (v) => {
      sub = v;
      draw();
    });
    const headSeg = UI.seg<Head>(
      [
        [sh, 'Head A'],
        [other, 'Head B'],
      ],
      head,
      (v) => {
        head = v;
        draw();
      },
      { label: 'Attention head' },
    );
    f.body.appendChild(h('div.stack', chips, h('div', headSeg)));
    UI.add(f.side, [tk, readout]);
    draw();
  },

  'att-steps': (host) => {
    const f = UI.fig(host, {
      do: 'One look-back, in four small steps',
      tag: 'real',
    });
    const M = model();
    const hd = subjHead();
    const b0 = hd * LM.DH;
    const ids = LM.context('the cat sat on the');
    const fw = M.forward(ids);
    const r = fw.T - 1;
    const ws = ids.map(label);
    // the part of a vector that belongs to this head
    const sl = (v: ArrayLike<number>): number[] => Array.from(v).slice(b0, b0 + LM.DH);
    const A = fw.att[hd][r];
    const S = fw.sc[hd][r];
    const kmax = Math.max(...fw.k.flatMap((v) => sl(v).map(Math.abs)), ...sl(fw.q[r]).map(Math.abs));
    const vmax = Math.max(...fw.v.flatMap((v) => sl(v).map(Math.abs)));
    let k = 0;
    const out = h('div.pad');
    const pips = h('div.pips');
    const titles = [
      '1. Every word prepares three short lists',
      '2. Match the question against every label',
      '3. Turn the scores into shares',
      '4. Blend what the words hand over',
    ];

    const draw = (): void => {
      set(
        pips,
        titles.map((_, i) => h('i' + (i === k ? '.on' : ''))),
      );
      back.disabled = k === 0;
      next.textContent = k === 3 ? 'Replay' : 'Next step';
      out.dataset.k = String(k);
      const head = h(
        'div.pad-h',
        h('b', titles[k]),
        labelDepth(h('span'), [
          `${k + 1}/4`,
          [`${LM.DH} components`, `cat ≈ ${S[2].toFixed(2)}`, pct(A[2]) + ' to cat', pct(A[2]) + ' from cat'][k],
          [
            `Q₁ ${sl(fw.q[r])[0].toFixed(2)} × K₁ ${sl(fw.k[2])[0].toFixed(2)}`,
            `÷ √${LM.DH} ≈ ${S[2].toFixed(2)}`,
            `sum ≈ ${Array.from(S)
              .reduce((sum, x) => sum + Math.exp(x), 0)
              .toFixed(2)}`,
            `cat V₁ × share ≈ ${(sl(fw.v[2])[0] * A[2]).toFixed(2)}`,
          ][k],
        ]),
      );
      if (k === 0) {
        set(
          out,
          head,
          UI.vrow('the', UI.vec(sl(fw.q[r]), 'q', { cw: 12, max: kmax }), { small: 'question', sel: true }),
          h('p.note', 'Each earlier word holds up a label:'),
          ws.map((w, i) => UI.vrow(w, UI.vec(sl(fw.k[i]), 'k', { cw: 12, max: kmax }))),
        );
        f.say({
          idea: 'The last token supplies the question and every token supplies a label.',
          closer: `Each head compares ${LM.DH} components. Cat supplies the orange row.`,
          full: `Cat contributes ${sl(fw.q[r])[0].toFixed(3)} × ${sl(fw.k[2])[0].toFixed(3)} in component 1 of the dot product.`,
        });
      } else if (k === 1) {
        set(
          out,
          head,
          ws.map((w, i) =>
            UI.vrow(w, UI.vec(sl(fw.k[i]), 'k', { cw: 12, max: kmax }), {
              after: 'score ' + S[i].toFixed(1),
              sel: i === 2,
            }),
          ),
        );
        f.say({
          idea: 'Matching the question to each label produces one score per token.',
          closer: `Cat’s scaled match is ≈ ${S[2].toFixed(2)}.`,
          full: `Cat: dot product ${(S[2] * Math.sqrt(LM.DH)).toFixed(2)} ÷ √${LM.DH} ≈ ${S[2].toFixed(2)}.`,
        });
      } else if (k === 2) {
        const bx = h('div');
        const bars = UI.bars(bx, { lw: '4.2em' });
        bars.set(
          ws.map((w, i) => ({
            t: w,
            p: A[i],
            cls: i === 2 ? 'hot' : '',
          })),
        );
        set(out, head, bx);
        f.say({
          idea: 'Softmax turns the scores into a fixed ink budget.',
          closer: `Cat gets ${pct(A[2])} of this head’s ink.`,
          full: `exp(${S[2].toFixed(3)}) ÷ ${Array.from(S)
            .reduce((n, score) => n + Math.exp(score), 0)
            .toFixed(3)} ≈ ${(100 * A[2]).toFixed(2)}%.`,
        });
      } else {
        const z = sl(fw.z[r]);
        set(
          out,
          head,
          ws.map((w, i) => {
            const row = UI.vrow(w, UI.vec(sl(fw.v[i]), 'v', { cw: 12, max: vmax }), {
              after: pct(A[i]) + ' share',
              sel: i === 2,
            });
            // the share fades the squares only, never the words
            row.style.setProperty('--w', (0.25 + 0.75 * A[i]).toFixed(2));
            return row;
          }),
          h('div.op', '='),
          UI.vrow('the', UI.vec(z, 'z', { cw: 12, max: Math.max(...z.map(Math.abs)) }), { small: 'what it gained' }),
        );
        f.say({
          idea: 'The shares weight the teal values before they are added.',
          closer: `Cat supplies ${pct(A[2])} of the weight in this blend.`,
          full: `Cat’s component 1 contribution is ${sl(fw.v[2])[0].toFixed(4)} × ${A[2].toFixed(4)} ≈ ${(sl(fw.v[2])[0] * A[2]).toFixed(4)}. All terms sum to ≈ ${z[0].toFixed(4)}.`,
        });
      }
    };

    const back = UI.btn(
      'Back',
      () => {
        k = Math.max(0, k - 1);
        draw();
      },
      'ghost sm',
    );
    const next = UI.btn(
      'Next step',
      () => {
        k = (k + 1) % 4;
        draw();
      },
      'sm',
    );
    f.body.appendChild(h('div.steps', back, pips, next));
    f.side.appendChild(out);
    draw();
  },

  'att-grid': (host) => {
    const f = UI.fig(host, {
      do: 'Every word looks back at once. Tap a square',
      tag: 'real',
    });
    const M = model();
    const sh = subjHead();
    const other: Head = sh === 0 ? 1 : 0;
    const ids = LM.seq('the cat sat on the mat');
    const fw = M.forward(ids);
    const T = fw.T;
    const ws = ids.map(label);
    let head: Head = sh;
    // the selected square: [reader, looked-at]
    let sel: [number, number] = [5, 2];
    const grid = h('div.grid', {
      style: {
        'grid-template-columns': 'auto repeat(' + T + ', minmax(0, 1fr))',
      },
    });

    const draw = (): void => {
      const A = fw.att[head];
      const cell = (w: string, t: number, c: number): HTMLElement => {
        if (c > t) return h('span.gc.na');
        return h(
          'button.gc' + (sel[0] === t && sel[1] === c ? '.sel' : '') + (A[t][c] > 0.45 ? '.lit' : ''),
          {
            type: 'button',
            style: { '--a': A[t][c].toFixed(3) },
            'aria-label': w + ' at ' + (t + 1) + ' looks at ' + ws[c] + ' at ' + (c + 1) + ': ' + pct(A[t][c]),
            'data-focus-key': `cell-${t}-${c}`,
            tabindex: sel[0] === t && sel[1] === c ? 0 : -1,
            'aria-pressed': String(sel[0] === t && sel[1] === c),
            onkeydown: (event: KeyboardEvent) => {
              const delta = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[event.key];
              if (!delta) return;
              event.preventDefault();
              event.stopPropagation();
              const row = Math.min(T - 1, Math.max(0, t + delta[0]));
              sel = [row, Math.min(row, Math.max(0, c + delta[1]))];
              draw();
              grid.querySelector<HTMLElement>('.gc.sel')?.focus({ preventScroll: true });
            },
            onclick: () => {
              sel = [t, c];
              draw();
            },
          },
          A[t][c] > 0 && A[t][c] < 0.005 ? '<1' : Math.round(A[t][c] * 100),
        );
      };
      set(
        grid,
        h('span.gh'),
        ws.map((w, i) =>
          h('span.gh' + (i === sel[1] ? '.picked' : ''), i === 0 ? { 'aria-label': 'Start token' } : null, i === 0 ? '0' : w),
        ),
        ws.map((w, t) => [
          h('span.gh.l' + (t === sel[0] ? '.picked' : ''), t === 0 ? { 'aria-label': 'Start token' } : null, t === 0 ? '0' : w),
          ws.map((_, c) => cell(w, t, c)),
        ]),
      );
      const [t, c] = sel;
      measureDepth(f.body, [
        `${ws[t]} → ${ws[c]}`,
        `Row sees ${t + 1} columns · ${pct(A[t][c])}`,
        `${(A[t][c] * 100).toPrecision(3)}% · row totals 100%`,
      ]);
      f.say({
        idea: `${ws[t]} reads ${t === c ? 'itself' : ws[c]}.`,
        closer: `Row ${t + 1} of this head gives column ${c + 1} ${pct(A[t][c])}. It can see ${t + 1} columns.`,
        full: `Of ${ws.length}² cells, ${ws.length} × (${ws.length} + 1) ÷ 2 = ${(ws.length * (ws.length + 1)) / 2} permit attention. This cell gets ≈ ${(A[t][c] * 100).toPrecision(3)}%.`,
      });
    };

    const headSeg = UI.seg<Head>(
      [
        [sh, 'Head A'],
        [other, 'Head B'],
      ],
      head,
      (v) => {
        head = v;
        draw();
      },
      { label: 'Attention head' },
    );
    f.body.appendChild(headSeg);
    f.side.appendChild(h('div.sq', grid));
    draw();
  },

  'att-scale': (host) => {
    const f = UI.fig(host, { do: 'Change the divisor. Where does the last “the” look?', tag: 'real' });
    const fw = model().forward(LM.context('the cat sat on the'));
    const t = fw.T - 1;
    const words = fw.ids.map(label);
    const cat = fw.ids.indexOf(LM.id.cat);
    const own = Math.sqrt(LM.DH);
    let head = 1 - subjHead();
    const bars = UI.bars(f.side, { lw: '4.2em' });

    const draw = (): void => {
      const div = sl.value;
      const sh = MX.shares(fw, head, t, div);
      const top = Math.max(...sh);
      const baseline = MX.shares(fw, head, t, own);
      bars.set(words.map((w, i) => ({ t: w, p: sh[i], mark: baseline[i], cls: sh[i] === top ? 'hot' : '' })));
      const p = pct(sh[cat]);
      const p0 = pct(MX.shares(fw, head, t, own)[cat]);
      measureDepth(f.side, [
        'Ink shares',
        `√8 baseline · cat ${p0} → ${p}`,
        `Cat score: ${(fw.sc[head][t][cat] * own).toFixed(2)} ÷ ${div.toFixed(2)}`,
      ]);
      f.say({
        idea:
          Math.abs(div - own) < 0.006
            ? 'This is the model’s divisor.'
            : div < own
              ? 'A smaller divisor emphasises the strongest link.'
              : div > own
                ? 'A larger divisor evens out the shares.'
                : 'This is the model’s divisor.',
        closer: `Cat gets ${p0} at √8 and ${p} at this setting.`,
        full: `Cat’s raw score ${(fw.sc[head][t][cat] * own).toFixed(3)} ÷ ${div.toFixed(2)} ≈ ${((fw.sc[head][t][cat] * own) / div).toFixed(3)}. Softmax gives it ≈ ${(100 * sh[cat]).toFixed(2)}%.`,
      });
    };

    const sl = UI.slider({
      label: 'Divide the products by',
      min: 1,
      max: 8,
      step: 0.01,
      value: own,
      fmt: (v) => v.toFixed(2),
      lo: '1: no division',
      hi: '8',
      on: draw,
    });
    const heads = UI.seg<number>(
      [
        [subjHead(), 'Animal head'],
        [1 - subjHead(), 'Other head'],
      ],
      head,
      (v) => {
        head = v;
        draw();
      },
      { label: 'Attention head' },
    );
    f.body.appendChild(h('div.stack', heads, sl.el));
    draw();
  },

  'att-reach': (host) => {
    const f = UI.fig(host, { do: 'Make the text longer and count the looks', tag: 'Real maths' });
    const stops = [LM.T, 100, 1000, 10000, 100000];
    const short = (n: number): string => (n < 1e6 ? UI.num(n) : UI.big(n));
    const n8 = LM.T;
    const x0 = 34;
    const step = 14;
    const dots = s(
      'g',
      null,
      Array.from({ length: n8 }, (_, t) =>
        Array.from({ length: t + 1 }, (_, p) => s('circle', { cx: x0 + p * step, cy: 10 + t * step, r: 4.5, fill: 'var(--fill)' })),
      ),
    );
    const end = x0 + (n8 - 1) * step;
    const solid = s('path', {
      d: `M${x0 - 5} 4V${10 + (n8 - 1) * step + 5}H${end + 6}Z`,
      fill: 'var(--fill)',
    });
    const label = s('text', { class: 'svgt', x: (x0 + end) / 2, y: 10 + n8 * step + 12, 'text-anchor': 'middle' });
    const svg = s('svg', {
      viewBox: `0 0 166 ${10 + n8 * step + 20}`,
      role: 'img',
      'aria-label': 'A triangle: each token looks at itself and every token before it',
    });
    const st = h('div.stat');

    const draw = (i: number): void => {
      const n = stops[i];
      const one = looks(n);
      const times = one / looks(n8);
      const newest = s('line', {
        x1: x0,
        x2: end,
        y1: 10 + (n8 - 1) * step,
        y2: 10 + (n8 - 1) * step,
        stroke: 'var(--deep)',
        'stroke-width': 3,
      });
      svg.replaceChildren(i ? solid : dots, newest, label);
      const height = 2 + Math.log10(times);
      svg.append(s('rect', { x: end + 12, y: 10, width: height * 4, height: 6, fill: 'var(--deep)' }));
      UI.trace(newest);
      labelDepth(label, [
        UI.num(n) + (i ? ' tokens · compressed' : ' tokens'),
        `Newest row: ${UI.num(n)} looks`,
        `${UI.num(n)} × ${UI.num(n + 1)} ÷ 2`,
      ]);
      set(
        st,
        h('div', h('b', short(one)), h('span', 'looks, one head')),
        h('div', h('b', short(one * GPT2_HEADS)), h('span', 'with GPT-2 small’s ' + GPT2_HEADS + ' heads')),
        h('div', h('b', short(times)), h('span', 'times our window')),
      );
      f.say({
        idea: 'Every row adds one look because each token can also see itself.',
        closer: `${UI.num(one)} looks for one head, ≈ ${UI.num(times)} times our window.`,
        full: `${UI.num(n)} × (${UI.num(n)} + 1) ÷ 2 = ${UI.num(one)} looks per head. At ${GPT2_HEADS} heads that would be ${UI.num(one * GPT2_HEADS)}.`,
      });
    };

    const sl = UI.slider({
      label: 'Tokens in the text',
      min: 0,
      max: stops.length - 1,
      value: 0,
      fmt: (i) => UI.num(stops[i]),
      lo: 'ours',
      hi: 'a book',
      on: draw,
    });
    f.body.appendChild(sl.el);
    UI.add(f.side, [h('div.stack', svg, st)]);
    draw(0);
  },
});
