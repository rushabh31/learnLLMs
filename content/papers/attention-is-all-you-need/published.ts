/* Figures of "Attention Is All You Need" that draw the paper's printed numbers, and the illustrations. */
import * as LM from '@/model/engine';
import { UI, h, s, set, type Chart, type Loop } from '@/ui';
import type { Visual } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './published.css';

/* Every number from the paper is typed here once. arXiv 1706.03762, version 7. */

type Pair = 'de' | 'fr';

/** Table 2: BLEU on newstest2014 and training cost in floating point operations, per language pair. Null: none given. */
type Scored = { bleu: number; cost: number | null } | null;
const TABLE_2: readonly { name: string; kind: 'one' | 'several' | 'base' | 'big'; de: Scored; fr: Scored }[] = [
  { name: 'ByteNet', kind: 'one', de: { bleu: 23.75, cost: null }, fr: null },
  { name: 'Deep-Att + PosUnk', kind: 'one', de: null, fr: { bleu: 39.2, cost: 1.0e20 } },
  { name: 'GNMT + RL', kind: 'one', de: { bleu: 24.6, cost: 2.3e19 }, fr: { bleu: 39.92, cost: 1.4e20 } },
  { name: 'ConvS2S', kind: 'one', de: { bleu: 25.16, cost: 9.6e18 }, fr: { bleu: 40.46, cost: 1.5e20 } },
  { name: 'MoE', kind: 'one', de: { bleu: 26.03, cost: 2.0e19 }, fr: { bleu: 40.56, cost: 1.2e20 } },
  { name: 'Deep-Att + PosUnk Ensemble', kind: 'several', de: null, fr: { bleu: 40.4, cost: 8.0e20 } },
  { name: 'GNMT + RL Ensemble', kind: 'several', de: { bleu: 26.3, cost: 1.8e20 }, fr: { bleu: 41.16, cost: 1.1e21 } },
  { name: 'ConvS2S Ensemble', kind: 'several', de: { bleu: 26.36, cost: 7.7e19 }, fr: { bleu: 41.29, cost: 1.2e21 } },
  // the paper prints one cost for each Transformer row, used for both pairs (agrees with Section 5.2 and Footnote 5)
  { name: 'Transformer (base model)', kind: 'base', de: { bleu: 27.3, cost: 3.3e18 }, fr: { bleu: 38.1, cost: 3.3e18 } },
  { name: 'Transformer (big)', kind: 'big', de: { bleu: 28.4, cost: 2.3e19 }, fr: { bleu: 41.8, cost: 2.3e19 } },
];

/** Table 3, rows "base" and "big". Layers is N, in each of the two halves. */
const TABLE_3_SIZES = {
  base: { layers: 6, heads: 8, width: 512, params: 65e6 },
  big: { layers: 6, heads: 16, width: 1024, params: 213e6 },
};

/** Table 3, rows "base" and (A): heads and BLEU on the development set, newstest2013. */
const TABLE_3_HEADS: readonly (readonly [heads: number, bleu: number])[] = [
  [1, 24.9],
  [4, 25.5],
  [8, 25.8],
  [16, 25.8],
  [32, 25.4],
];

const b = (x: string | number): string => '<b>' + x + '</b>';

/** A text label in a chart, at viewBox coordinates. The chart kit's own captions would land on ticks. */
const label = (ch: Chart, x: number, y: number, t: string, anchor = 'start'): SVGTextElement => {
  const e = s('text', { x, y, 'text-anchor': anchor }, t);
  ch.el.insertBefore(e, ch.g);
  return e;
};

/* ---------- why it was hard: a relay against a direct look (an illustration; it only counts the drawing) ---------- */

export const relay: Visual = (host) => {
  const f = UI.fig(host, { do: 'Drag to make the sentence longer, then play', tag: 'sketch' });

  const curve = 'M314 51Q165 -1 16 51';
  const solid = s('path', { class: 'solid', d: curve });
  const marks = s('g');
  const dot = s('circle', { class: 'token', r: 6 });
  const svg = s(
    'svg',
    { class: 'chart', viewBox: '0 0 330 96', width: '100%', role: 'img' },
    s('path', { class: 'look', d: curve }),
    solid,
    s('text', { x: 165, y: 17, 'text-anchor': 'middle' }, 'one look'),
    marks,
    s('text', { class: 'end', x: 16, y: 87, 'text-anchor': 'middle' }, 'cat'),
    s('text', { class: 'end', x: 314, y: 87, 'text-anchor': 'middle' }, '___'),
    dot,
  );
  const hops = h('b');
  const hopsLabel = h('span');
  const direct = h('div', h('b', '1'), h('span', 'step, looking straight there'));
  UI.add(f.side, [svg, h('div.stat', h('div', hops, hopsLabel), direct)]);

  let n = 3;
  let run: Loop | null = null;
  let fade: Loop | null = null;
  let els: SVGElement[] = [];
  const x = (i: number): number => 16 + (298 * i) / (n + 1);

  /** The drawing with the note `at` hand-overs along: 0 is on "cat", n + 1 is on the blank. */
  const show = (at: number): void => {
    const i = Math.floor(at),
      t = at - i;
    dot.setAttribute('cx', String(x(at)));
    dot.setAttribute('cy', String(60 - 4 * t * (1 - t) * 16));
    els.forEach((e, k) => e.classList.toggle('passed', k <= i && at > 0));
    hops.textContent = String(i);
    // until the note arrives the count is a running one, not the relay's total
    hopsLabel.textContent = at >= n + 1 ? 'hand-overs, word by word' : 'hand-overs so far';
  };
  const rest = (): void => {
    f.say(
      'With ' +
        b(n) +
        (n === 1 ? ' word' : ' words') +
        ' in between, what “cat” has to say is handed over ' +
        b(n + 1) +
        ' times before it reaches the blank. Press play.',
    );
  };
  const reset = (): void => {
    run?.stop();
    fade?.stop();
    run = fade = null;
    play.disabled = false;
    solid.style.opacity = '0';
    els = Array.from({ length: n + 2 }, (_, i) =>
      i === 0 || i === n + 1
        ? s('rect', { class: 'mark', x: x(i) - 9, y: 51, width: 18, height: 18, rx: 5 })
        : s('circle', { class: 'mark', cx: x(i), cy: 60, r: Math.min(5, 120 / n) }),
    );
    // at its start the words in between are the running sentence's own
    const between = n === 3 ? ['sat', 'on', 'the'] : [];
    set(marks, [...els, ...between.map((w, i) => s('text', { class: 'end', x: x(i + 1), y: 87, 'text-anchor': 'middle' }, w))]);
    const what = between.length ? between.join(', ') : n + (n === 1 ? ' word' : ' words');
    svg.setAttribute('aria-label', 'A row from “cat” to the blank with ' + what + ' between them');
    show(0);
    rest();
  };
  const arrive = (): void => {
    run = null;
    show(n + 1);
    play.disabled = false;
    f.say(
      'The relay took ' + b(n + 1) + ' hand-overs, one after another. A direct look takes ' + b(1) + ' step, however long the sentence is.',
    );
    fade = UI.tween(
      host,
      300,
      (t) => (solid.style.opacity = String(t)),
      () => UI.pulse(direct),
    );
  };

  const play = UI.btn(
    'Play',
    () => {
      reset();
      if (!UI.motion()) return arrive();
      play.disabled = true;
      const each = Math.min(160, 2400 / (n + 1));
      const t0 = performance.now();
      run = UI.loop(host, () => {
        const at = (performance.now() - t0) / each;
        if (at < n + 1) return void show(at);
        arrive();
        return false;
      });
      run.stopped = arrive;
    },
    'go',
  );
  const sl = UI.slider({
    label: 'Words between “cat” and the blank',
    min: 1,
    max: 40,
    value: n,
    lo: '1',
    hi: '40',
    on: (v) => {
      n = v;
      reset();
    },
  });
  UI.add(f.body, [sl.el, h('div.mt', play)]);
  reset();
};

/* ---------- see it work: the paper's two models next to ours ---------- */

type Size = 'base' | 'big' | 'ours';

export const stack: Visual = (host) => {
  const f = UI.fig(host, { do: 'Switch between the paper’s models and ours', tag: 'Published sizes' });
  const ours = model();
  const OUR_LAYERS = 1; // the engine has one block; it has no constant for that
  const sizes = {
    base: {
      ...TABLE_3_SIZES.base,
      layersText: TABLE_3_SIZES.base.layers + ' + ' + TABLE_3_SIZES.base.layers,
      all: UI.big(TABLE_3_SIZES.base.params),
    },
    big: {
      ...TABLE_3_SIZES.big,
      layersText: TABLE_3_SIZES.big.layers + ' + ' + TABLE_3_SIZES.big.layers,
      all: UI.big(TABLE_3_SIZES.big.params),
    },
    ours: { layers: OUR_LAYERS, heads: LM.NH, width: LM.D, params: ours.n, layersText: String(OUR_LAYERS), all: UI.num(ours.n) },
  };
  const times = (p: number): string => UI.num(Math.round(p / ours.n / 1000) * 1000);

  // Section 3.1: a layer that writes has a third part, a look at what was read
  const cards = (count: number, parts: readonly string[]): HTMLElement[] =>
    Array.from({ length: count }, () =>
      h(
        'span.card',
        parts.map((p) => h('i.' + p)),
      ),
    );
  const reads = h('div.stk');
  const readsCap = h('span');
  const writes = h('div.stk');
  const drawing = h('div.draw', { role: 'img' }, h('div.half', reads, readsCap), h('div.half', writes, h('span', 'writes')));
  const values = [h('dd'), h('dd'), h('dd'), h('dd')];
  const rows = h(
    'dl.sizes',
    ['Layers', 'Heads in each layer', 'Numbers for each word', 'Numbers in all'].map((t, i) => h('div', h('dt', t), values[i])),
  );
  UI.add(f.side, [
    drawing,
    h('div.note.legend', h('span.self', 'look-back ·'), h('span.input', 'look at the input ·'), h('span.think', 'thinking')),
    rows,
    h('div.note', 'Paper’s sizes: Table 3, rows “base” and “big”.'),
  ]);

  const draw = (v: Size): void => {
    const m = sizes[v],
      paper = v !== 'ours';
    set(reads, paper ? cards(m.layers, ['self', 'think']) : null);
    reads.classList.toggle('none', !paper);
    readsCap.textContent = paper ? 'reads' : 'no reading half';
    set(writes, cards(m.layers, paper ? ['self', 'input', 'think'] : ['self', 'think']));
    drawing.setAttribute(
      'aria-label',
      paper
        ? m.layers +
            ' layers that read, each a look-back and thinking. ' +
            m.layers +
            ' layers that write, each a look-back, a look at the input and thinking.'
        : 'No reading half. One layer that writes: a look-back and thinking.',
    );
    [m.layersText, String(m.heads), UI.num(m.width), m.all].forEach((t, i) => (values[i].textContent = t));
    f.say(
      v === 'base'
        ? 'The paper’s standard model: ' +
            b(m.layers) +
            ' layers that read and ' +
            b(m.layers) +
            ' that write, ' +
            b(m.heads) +
            ' heads in each, ' +
            b(m.all) +
            ' numbers in all.'
        : v === 'big'
          ? 'The big model doubles the numbers for each word and the heads. It has ' +
            b(m.all) +
            ' numbers, about ' +
            b(times(m.params)) +
            ' times ours.'
          : 'Ours: ' +
            b(m.layers) +
            ' layer that writes, ' +
            b(m.heads) +
            ' heads, ' +
            b(m.all) +
            ' numbers. The paper’s standard model is about ' +
            b(times(sizes.base.params)) +
            ' times larger, and built from the same parts.',
    );
  };

  f.body.appendChild(
    UI.seg<Size>(
      [
        ['base', 'Paper, base'],
        ['big', 'Paper, big'],
        ['ours', 'Ours'],
      ],
      'base',
      draw,
      { label: 'Model' },
    ),
  );
  draw('base');
};

/* ---------- what they found: score against training cost ---------- */

export const results: Visual = (host) => {
  const f = UI.fig(host, { do: 'Switch language pair. Higher is better, left is cheaper', tag: 'Published results' });
  const box = h('div');
  const li = (mark: string, t: string): HTMLElement => h('span', h('span', { 'aria-hidden': 'true' }, mark), ' ' + t);
  UI.add(f.side, [
    box,
    h('div.note.legend', li('○', 'one model'), li('□', 'several models combined'), li('●', 'the Transformer')),
    h('div.note', 'Table 2 of the paper. Models with no cost given there are left out.'),
  ]);
  const POWERS = [18, 19, 20, 21];

  const draw = (pair: Pair): void => {
    // a point needs both a score and a cost
    const pts = TABLE_2.flatMap((m) => {
      const p = m[pair];
      return p?.cost ? [{ kind: m.kind, bleu: p.bleu, cost: p.cost }] : [];
    });
    const base = pts.find((p) => p.kind === 'base')!,
      big = pts.find((p) => p.kind === 'big')!,
      earlier = pts.filter((p) => p.kind === 'one' || p.kind === 'several');
    const cheapest = Math.min(...earlier.map((p) => p.cost));
    const de = pair === 'de';

    if (import.meta.env.DEV) {
      // the claims of the two sentences below, read back from the data
      const ok = de
        ? earlier.every((p) => p.bleu < base.bleu && p.cost > base.cost) && big.cost > base.cost && big.bleu > base.bleu
        : earlier.every((p) => p.bleu > base.bleu && p.bleu < big.bleu) && Math.round(cheapest / base.cost) === 30;
      if (!ok) throw new Error('aiayn-results: the sentence for ' + pair + ' no longer matches Table 2');
    }

    const ticks = de ? [24, 26, 28] : [38, 40, 42];
    const ch = UI.chart({
      w: 330,
      h: 170,
      pl: 30,
      pb: 38,
      x: [18, 21.5],
      // half a point below the lowest tick, so its label clears the labels of the cost axis
      y: de ? [23.5, 29] : [37.5, 42.5],
      label:
        'BLEU against training cost, ' +
        (de ? 'English to German' : 'English to French') +
        '. The Transformer scores ' +
        base.bleu +
        ' for its standard model and ' +
        big.bleu +
        ' for its big one.',
    });
    ticks.forEach((t) => {
      ch.el.insertBefore(s('line', { class: 'ax', x1: ch.pl, x2: 320, y1: ch.sy(t), y2: ch.sy(t), 'stroke-dasharray': '2 4' }), ch.g);
      label(ch, ch.pl - 6, ch.sy(t) + 4, String(t), 'end');
    });
    ch.el.insertBefore(s('line', { class: 'ax', x1: ch.pl, x2: 320, y1: 132, y2: 132 }), ch.g);
    // the power is a raised tspan: the superscript digits are not all in the mono font, and fall back unevenly
    POWERS.forEach((e) => label(ch, ch.sx(e), 148, '10', 'middle').appendChild(s('tspan', { class: 'pow', dy: -5 }, String(e))));
    label(ch, 175, 166, 'training cost, in operations', 'middle');
    label(ch, 2, 9, 'BLEU');

    pts.forEach((p) => {
      const cx = ch.sx(Math.log10(p.cost)),
        cy = ch.sy(p.bleu);
      ch.g.appendChild(
        p.kind === 'several'
          ? s('rect', { class: 'hollow', x: cx - 4, y: cy - 4, width: 8, height: 8 })
          : p.kind === 'one'
            ? s('circle', { class: 'hollow', cx, cy, r: 4 })
            : s('circle', { class: 'ours', cx, cy, r: 5 }),
      );
      if (p.kind === 'base' || p.kind === 'big') ch.g.appendChild(s('text', { class: 'name', x: cx + 9, y: cy + 4 }, p.kind));
    });
    set(box, ch.el);

    f.say(
      de
        ? 'The standard model scores ' +
            b(base.bleu) +
            ', above every earlier model here, and it is the cheapest on the chart. The big one reaches ' +
            b(big.bleu) +
            '.'
        : 'Here the standard model scores ' +
            b(base.bleu) +
            ', below the others, for about a thirtieth of the cost of the cheapest of them. The big one leads with ' +
            b(big.bleu) +
            '.',
    );
  };

  f.body.appendChild(
    UI.seg<Pair>(
      [
        ['de', 'English to German'],
        ['fr', 'English to French'],
      ],
      'de',
      draw,
      { label: 'Language pair' },
    ),
  );
  draw('de');
};

/* ---------- what they found: how many heads ---------- */

export const headcount: Visual = (host) => {
  const f = UI.fig(host, { do: 'Drag to change the number of heads', tag: 'Published results' });
  const width = TABLE_3_SIZES.base.width;
  const best = Math.max(...TABLE_3_HEADS.map(([, v]) => v));
  const strip = h('div.strip', { 'aria-hidden': 'true' });
  const cap = h('div.note');

  const ch = UI.chart({
    w: 330,
    h: 150,
    pl: 34,
    pb: 38,
    x: [-0.3, 4.3],
    y: [24.6, 26],
    label: 'BLEU by number of heads: ' + TABLE_3_HEADS.map(([n, v]) => n + ' heads, ' + v.toFixed(1)).join('; '),
  });
  // room above the plot for the y caption
  ch.el.setAttribute('viewBox', '0 -15 330 165');
  [25, 25.5, 26].forEach((t) => {
    ch.el.insertBefore(s('line', { class: 'ax', x1: ch.pl, x2: 320, y1: ch.sy(t), y2: ch.sy(t), 'stroke-dasharray': '2 4' }), ch.g);
    label(ch, ch.pl - 6, ch.sy(t) + 4, t.toFixed(1), 'end');
  });
  ch.el.insertBefore(s('line', { class: 'ax', x1: ch.pl, x2: 320, y1: 112, y2: 112 }), ch.g);
  TABLE_3_HEADS.forEach(([n], i) => label(ch, ch.sx(i), 128, String(n), 'middle'));
  label(ch, ch.sx(2), 146, 'heads', 'middle');
  label(ch, 2, -4, 'BLEU');
  ch.line(TABLE_3_HEADS.map(([, v], i) => [i, v] as const));
  const dots = TABLE_3_HEADS.map(([, v], i) => ch.dot(i, v, 3.5));
  const score = ch.text(0, 0, '', 'svgt', 'middle');
  UI.add(f.side, [
    ch.el,
    h('div.note', 'Table 3, rows “base” and (A). Scored on the paper’s practice set, so lower than the test scores before.'),
  ]);

  const draw = (k: number): void => {
    const [n, v] = TABLE_3_HEADS[k];
    const each = width / n;
    set(
      strip,
      Array.from({ length: n }, () => h('i')),
    );
    cap.textContent = width + ' numbers, shared by ' + n + (n === 1 ? ' head: ' : ' heads: ') + each + ' each';
    dots.forEach((d, i) => {
      d.classList.toggle('chosen', i === k);
      d.setAttribute('r', i === k ? '7' : '3.5');
    });
    score.textContent = v.toFixed(1);
    score.setAttribute('x', String(ch.sx(k)));
    score.setAttribute('y', String(ch.sy(v) - 12));
    const at = b(v.toFixed(1));
    f.say(
      n === 1
        ? 'One head keeps all ' + b(width) + ' numbers and scores ' + at + ', which is ' + b((best - v).toFixed(1)) + ' below the best.'
        : n === 32
          ? b(n) + ' heads leave ' + b(each) + ' numbers for each, and the score slips to ' + at + '. More heads is not always better.'
          : b(n) +
            ' heads with ' +
            b(each) +
            ' numbers each ' +
            (n === 16 ? 'also score ' : 'score ') +
            at +
            '.' +
            (n === TABLE_3_SIZES.base.heads ? ' This is the setting the paper uses.' : ''),
    );
  };

  const sl = UI.slider({
    label: 'Heads',
    min: 0,
    max: TABLE_3_HEADS.length - 1,
    value: 2,
    fmt: (k) => TABLE_3_HEADS[k][0],
    lo: '1',
    hi: '32',
    on: (v) => draw(Math.round(v)),
  });
  // a screen reader should hear the number of heads, not the number of the stop
  const input = sl.el.querySelector('input')!;
  const named = (): void => input.setAttribute('aria-valuetext', TABLE_3_HEADS[sl.value][0] + ' heads');
  input.addEventListener('input', named);
  named();
  UI.add(f.body, [sl.el, h('div.share', strip, cap)]);
  draw(2);
};

/* ---------- the maths, gently: a position stamp made of waves ---------- */

/*
 * The paper's Section 3.5: PE(pos, 2i) = sin(pos / 10000^(2i/d)), PE(pos, 2i+1) = cos(pos / 10000^(2i/d)).
 * Self-check with d = 16: PE(0) is 0, 1, 0, 1, ...; PE(3) starts 0.14, -0.99, 0.81, 0.58.
 */
const PAPER_WIDTH = TABLE_3_SIZES.base.width;
const rate = (i: number): number => 1 / 10000 ** ((2 * i) / LM.D);
const pe = (pos: number): number[] => Array.from({ length: LM.D }, (_, j) => (j % 2 ? Math.cos : Math.sin)(pos * rate(j >> 1)));

export const waves: Visual = (host) => {
  const f = UI.fig(host, { do: 'Drag to move the word along the sentence', tag: 'Real maths' });
  const END = 50,
    W = 330,
    PL = 26,
    GUTTER = 68;
  const ch = UI.chart({
    w: W,
    h: 130,
    pl: PL,
    pb: 24,
    // stretched so that place 50 lands before the gutter that holds the names of the waves
    x: [0, (END * (W - PL - 10)) / (W - PL - GUTTER)],
    y: [-1, 1],
    label: 'Three of the waves in a position stamp, from place 0 to place 50: a fast one, a slower one and the slowest of these',
  });
  const right = ch.sx(END);
  [-1, 0, 1].forEach((t) => {
    ch.el.insertBefore(s('line', { class: 'ax', x1: PL, x2: right, y1: ch.sy(t), y2: ch.sy(t), 'stroke-dasharray': '2 4' }), ch.g);
    label(ch, PL - 6, ch.sy(t) + 4, String(t).replace('-', '−'), 'end');
  });
  [0, 25, 50].forEach((t) => label(ch, ch.sx(t), 124, String(t), 'middle'));
  // between two ticks: at the right edge it reads as one more line of the wave names above it
  label(ch, ch.sx(37.5), 124, 'place', 'middle');

  const names = [['fast'], ['slower'], ['slowest', 'of these']];
  // each name sits at the height where its wave ends, pushed apart where two ends are close
  const ends = names.map((lines, i) => ({ i, lines, y: ch.sy(Math.sin(END * rate(i))) })).sort((p, q) => p.y - q.y);
  let free = -Infinity;
  for (const e of ends) {
    e.y = Math.max(e.y, free);
    free = e.y + 13 * e.lines.length;
  }
  let limit = 106;
  for (const e of [...ends].reverse()) {
    e.y = Math.min(e.y, limit - 13 * (e.lines.length - 1));
    limit = e.y - 13;
  }
  for (const e of ends)
    ch.el.insertBefore(
      s(
        'text',
        { class: 'wn wn' + e.i },
        e.lines.map((t, k) => s('tspan', { x: right + 7, y: e.y + 4 + 13 * k }, t)),
      ),
      ch.g,
    );
  names.forEach((_, i) =>
    ch.line(
      Array.from({ length: END * 5 + 1 }, (_p, k) => [k / 5, Math.sin((k / 5) * rate(i))] as const),
      'wave w' + i,
    ),
  );
  const mark = s('rect', { class: 'at', y: ch.sy(1), width: 3, height: ch.sy(-1) - ch.sy(1) });
  const hair = s('line', { class: 'hair', y1: ch.sy(1), y2: ch.sy(-1) });
  ch.g.append(mark, hair);
  const dots = names.map(() => ch.dot(0, 0, 4));

  const strip = h('div');
  UI.add(f.side, [
    strip,
    ch.el,
    h('div.note', 'The paper’s formula, on a stamp of ' + LM.D + ' numbers like ours. The paper’s stamps have ' + PAPER_WIDTH + '.'),
  ]);

  const draw = (pos: number): void => {
    set(strip, UI.vrow('stamp', UI.vec(pe(pos), 'pos', { max: 1 })));
    const x = ch.sx(pos);
    mark.setAttribute('x', String(x - 3));
    hair.setAttribute('x1', String(x + 0.5));
    hair.setAttribute('x2', String(x + 0.5));
    dots.forEach((d, i) => {
      d.setAttribute('cx', String(x));
      d.setAttribute('cy', String(ch.sy(Math.sin(pos * rate(i)))));
    });
    f.say(
      pos === 0
        ? 'At place ' + b(0) + ' every wave is at its start. Drag to move along the sentence.'
        : 'At place ' +
            b(pos) +
            ' the stamp has changed. The numbers on the left swing quickly as you drag, and the ones on the right barely move. No two places here get the same stamp.',
    );
  };

  const sl = UI.slider({ label: 'Place in the sentence', min: 0, max: END, value: 3, lo: '0', hi: String(END), on: draw });
  f.body.appendChild(sl.el);
  draw(3);
};

/* ---------- read it yourself: the abstract's claim, term by term ---------- */

// Abstract, arXiv 1706.03762 version 7
const CLAIM =
  'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.';

/** In the order they appear in the sentence. */
const TERMS: readonly (readonly [term: string, gloss: string])[] = [
  ['network architecture', 'The design of a model: which parts it has and how numbers move through them. Not the numbers it learns.'],
  [
    'attention mechanisms',
    'A way for a word to look at other words and take what it needs. It is the look-back from the lesson Attention.',
  ],
  ['recurrence', 'Reading one word at a time and handing a note along. It is the relay from earlier on this page.'],
  ['convolutions', 'Sliding a small window along the text and reading a few neighbouring words at a time.'],
];

export const abstract: Visual = (host) => {
  const f = UI.fig(host, { do: 'Tap an underlined term, or read it in plain words', tag: 'From the abstract' });

  const pick = (k: number): void => {
    btns.forEach((e, i) => {
      e.classList.toggle('on', i === k);
      e.setAttribute('aria-pressed', String(i === k));
    });
    f.say(k < 0 ? 'Four terms carry this sentence. Tap one.' : b(TERMS[k][0]) + ': ' + TERMS[k][1]);
  };
  /** The paper's sentence or our paraphrase of it, each labelled as what it is. */
  const show = (ours: boolean): void => {
    q.hidden = ours;
    plain.hidden = !ours;
    tag.textContent = ours ? 'Our words' : 'From the abstract';
    note.textContent = ours ? 'Our paraphrase of that sentence.' : 'From the paper’s abstract.';
  };
  const btns = TERMS.map(([term], i) => h('button.aq-term', { type: 'button', onclick: () => pick(i) }, term));

  const q = h('p.aq-q', '“');
  let rest = CLAIM;
  TERMS.forEach(([term], i) => {
    const [before, after] = rest.split(term);
    q.append(before, btns[i]);
    rest = after;
  });
  q.append(rest + '”');
  const plain = h(
    'p.aq-plain',
    { hidden: true },
    'The authors built a new design for a model and called it the Transformer. In it, the only way a word learns about the other words is by looking at them. It drops two older methods completely: reading one word at a time, and sliding a small window along the text.',
  );
  const note = h('p.note');
  UI.add(f.side, [h('div.pad.aq', q, plain), note]);
  const tag = host.querySelector('.live')!;

  f.body.appendChild(
    UI.seg<'paper' | 'plain'>(
      [
        ['paper', 'The paper’s words'],
        ['plain', 'Plain words'],
      ],
      'paper',
      (v) => {
        show(v === 'plain');
        pick(-1);
        if (v === 'plain') f.say('The same claim without the four terms. Switch back and tap one to see what it stood for.');
      },
      { label: 'Wording' },
    ),
  );
  show(false);
  pick(-1);
};
