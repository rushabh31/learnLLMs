/* Visuals for the lesson "context" (attention: how a word looks back at earlier words). */
import * as LM from '@/model/engine';
import { UI, h, s, set, pct, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import { GPT2_HEADS, looks } from './recipe';
import * as MX from '@/visuals/maths';
import { model, SUBJ, words, q, label, subjHead, subjChips } from '@/visuals/shared';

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
        b = t[t.length - 1];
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
      bars.set(UI.topItems(p, 6, look === 'on' ? top.w : null));
      f.say(
        look === 'on'
          ? 'Now the last word can reach back to <b>' +
              w[1] +
              '</b>, and <b>' +
              top.w +
              '</b> jumps to ' +
              pct(top.p) +
              '. Tap the animal: the answer follows it.'
          : 'With looking back switched off, the blank only knows that some place is coming. Tap the animal: <b>nothing moves</b>. ' +
              'The model cannot see who is sitting.',
      );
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
          sub: ws.map((_, i) => (i <= r ? pct(A[i]) : '')),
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
      f.say(
        r === 0
          ? 'The start marker is the first thing the model reads, so it can only look at itself.'
          : r === 5 && head === sh
            ? 'Reading from the last ' +
              q('the') +
              ', this head puts <b>' +
              pct(A[2]) +
              '</b> of its highlighter on <b>' +
              sub +
              '</b>. Nobody told it to. During training it found out that the animal is what predicts the place.'
            : r === 5
              ? 'The other head spreads its highlighter around, a little on everything. Heads take on different jobs, ' +
                'and not every job is easy to name.'
              : 'When the model reads <b>' +
                who +
                '</b>, this head looks mostly at <b>' +
                most +
                '</b> (' +
                pct(A[bi]) +
                '). The faded words come later, and a word can never look ahead: when writing, they do not exist yet.',
      );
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
    f.side.appendChild(tk);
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
      out.dataset.k = String(k);
      const head = h('div.pad-h', h('b', titles[k]));
      if (k === 0) {
        set(
          out,
          head,
          UI.vrow('the', UI.vec(sl(fw.q[r]), 'q', { cw: 12, max: kmax }), { small: 'question', sel: true }),
          h('p.note', 'Each earlier word holds up a label:'),
          ws.map((w, i) => UI.vrow(w, UI.vec(sl(fw.k[i]), 'k', { cw: 12, max: kmax }))),
        );
        f.say(
          'The last ' +
            q('the') +
            ' makes a <b>question</b> list (blue): roughly, ' +
            q('who is this sentence about?') +
            ' Every word also makes a <b>label</b> list (orange) of what it offers, and a third list for step 4.',
        );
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
        f.say(
          'Multiply the question with each label, number by number, and add up. A label that lines up with the question gets ' +
            'a high score. <b>cat</b> scores ' +
            S[2].toFixed(1) +
            ', far above the rest.',
        );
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
        f.say(
          'A function called softmax turns the scores into shares that add up to 100%. A clear winner takes nearly everything: ' +
            '<b>cat gets ' +
            pct(A[2]) +
            '</b>.',
        );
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
        f.say(
          'Each word hands over its third list (teal), weighted by its share. So the blend is almost exactly what <b>cat</b> ' +
            'handed over. Added to ' +
            q('the') +
            ', it carries the news: a cat is sitting.',
        );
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
            'aria-label': w + ' looks at ' + ws[c] + ': ' + pct(A[t][c]),
            onclick: () => {
              sel = [t, c];
              draw();
            },
          },
          Math.round(A[t][c] * 100),
        );
      };
      set(
        grid,
        h('span.gh'),
        ws.map((w) => h('span.gh', w)),
        ws.map((w, t) => [h('span.gh.l', w), ws.map((_, c) => cell(w, t, c))]),
      );
      const [t, c] = sel;
      f.say(
        'Row = the word reading, column = the word it looks at. Reading <b>' +
          ws[t] +
          '</b>, this head gives ' +
          pct(A[t][c]) +
          ' of its attention to <b>' +
          ws[c] +
          '</b>' +
          (t === c ? ' (itself)' : '') +
          '. The empty corner is the future: no looking ahead.',
      );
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
      bars.set(words.map((w, i) => ({ t: w, p: sh[i], cls: sh[i] === top ? 'hot' : '' })));
      const p = pct(sh[cat]);
      const p0 = pct(MX.shares(fw, head, t, own)[cat]);
      const d = '<b>' + div.toFixed(2) + '</b>';
      f.say(
        Math.abs(div - own) < 0.006
          ? 'This is the model’s own setting, √8 = ' + own.toFixed(2) + '. In this head <b>cat</b> gets <b>' + p + '</b> of the share.'
          : div < own
            ? 'Dividing by only ' +
              d +
              ' leaves bigger scores, and softmax turns bigger gaps into a clearer winner: <b>cat</b> gets <b>' +
              p +
              '</b>, up from ' +
              p0 +
              '.'
            : 'Dividing by ' +
              d +
              ' shrinks every gap between the scores, so the share is spread more evenly: <b>cat</b> gets <b>' +
              p +
              '</b>, down from ' +
              p0 +
              '.',
      );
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
    const b = (x: string | number): string => '<b>' + x + '</b>';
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
      svg.replaceChildren(i ? solid : dots, label);
      label.textContent = UI.num(n) + ' tokens';
      set(
        st,
        h('div', h('b', short(one)), h('span', 'looks, one head')),
        h('div', h('b', short(one * GPT2_HEADS)), h('span', 'with GPT-2 small’s ' + GPT2_HEADS + ' heads')),
        h('div', h('b', short(times)), h('span', 'times our window')),
      );
      f.say(
        [
          `Our model reads at most ${b(n)} tokens at a time. Each looks at itself and everything before it: ${b(one)} looks for one head, ${b(one * LM.NH)} for our two.`,
          `${b(UI.num(n))} tokens, a paragraph: ${b(UI.num(one))} looks for one head, about ${b(UI.num(Math.round(times / 10) * 10))} times what our window needs.`,
          `${b(UI.num(n))} tokens: ${b(UI.num(one))} looks for one head. The text is ${UI.num(n / n8)} times longer than our window, and the looking is about ${b(UI.num(Math.round(times / 100) * 100))} times more.`,
          `${b(UI.num(n))} tokens: about ${b(UI.big(one))} looks for one head. Ten times the text, and about a hundred times the looking.`,
          `${b(UI.num(n))} tokens, a long book: about ${b(UI.big(one))} looks for a single head. Ten times the text is a hundred times the looking.`,
        ][i],
      );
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
