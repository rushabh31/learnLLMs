/* Figures of "Attention Is All You Need" that draw the paper's printed numbers, and the illustrations. */
import * as LM from '@/model/engine';
import { UI, h, s, set } from '@/ui';
import type { Visual } from '@/visuals/define';
import { model } from '@/visuals/shared';
import { signedNumber, stampPair, waveDivisor } from './maths';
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

const depth = (): number => Number(document.documentElement.dataset.depth ?? 1);
const note = (text: string): HTMLElement => h('div.note.pub-note', text);
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const signed = (n: number, digits = 2): string => (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n).toFixed(digits);

export const relay: Visual = (host) => {
  const f = UI.fig(host, { do: 'Send a note from “cat” to the blank', tag: 'sketch' });
  const tiles = h('div');
  const path = s('path', { class: 'relay-route' });
  const dots = s('g');
  const packet = s('circle', { class: 'pub-picked', r: 5 });
  const diagram = s('svg', { class: 'relay-arc', viewBox: '0 0 400 48', preserveAspectRatio: 'none', role: 'img' }, path, dots, packet);
  const counts = h('div.depth-closer.pub-readout');
  const ruler = h('div.depth-full');
  type Route = 'relay' | 'direct';
  let mode: Route = 'relay';
  let longer = false;
  let motion: ReturnType<typeof UI.tween> | undefined;

  const draw = (animate = false): void => {
    motion?.stop();
    const direct = mode === 'direct';
    const words = longer ? ['cat', 'sat', 'near', 'the', 'very', 'old', '___'] : ['cat', 'sat', 'on', 'the', '___'];
    const hops = words.length - 1;
    const gap = 400 / words.length;
    const row = UI.toks(words, { sel: 0 });
    row.classList.add('pub-grid');
    host.style.setProperty('--parts', String(words.length));
    set(tiles, row);
    path.setAttribute(
      'd',
      direct ? `M${gap / 2} 40 Q200 -20 ${400 - gap / 2} 40` : `M${gap / 2} 40` + ` q${gap / 2} -27 ${gap} 0`.repeat(hops),
    );
    diagram.setAttribute('aria-label', direct ? 'One link from cat to the blank' : `A relay through ${hops} links from cat to the blank`);
    set(
      dots,
      range(words.length)
        .filter((i) => !direct || i === 0 || i === hops)
        .map((i) => s('circle', { cx: gap * (i + 0.5), cy: 40, r: 3 })),
    );
    const travel = (t: number): void => {
      const links = direct ? 1 : hops;
      const leg = Math.min(links - 1, Math.floor(t * links));
      const u = Math.min(1, (t * links - leg) * 1.2);
      packet.setAttribute('cx', String(gap * (direct ? 0.5 + hops * u : leg + 0.5 + u)));
      packet.setAttribute('cy', String(40 - (direct ? 120 : 54) * u * (1 - u)));
    };
    travel(animate ? 0 : 1);
    if (animate)
      motion = UI.tween(
        host,
        550,
        (t) => travel(1 - Math.cbrt(1 - t)),
        () => travel(1),
      );
    set(counts, h('span', h('b', hops), ' relay hand-overs'), h('span', h('b', 1), ' direct look'));
    set(
      ruler,
      s(
        'svg',
        {
          class: 'chart relay-ruler',
          viewBox: '0 0 400 23',
          preserveAspectRatio: 'none',
          role: 'img',
          'aria-label': `Distance ruler in gaps, zero to ${hops}`,
        },
        range(words.length).map((i) => s('text', { x: gap * (i + 0.5), y: 16, 'text-anchor': 'middle' }, i)),
      ),
    );
    const summary = direct
      ? 'A direct look carries the note from “cat” to the blank in <b>1</b> link.'
      : `The note reaches the blank in <b>${hops}</b> hand-overs.`;
    f.say({
      idea: summary,
      closer: summary + ' Both paths cover the same distance.',
      full: `${hops - 1} words in between + 1 = ${hops} relay links. The direct look crosses those gaps in one link.`,
    });
  };
  const paths = UI.seg<Route>(
    [
      ['relay', 'Relay'],
      ['direct', 'Direct look'],
    ],
    mode,
    (next) => {
      mode = next;
      draw(true);
    },
    { label: 'Path between cat and the blank' },
  );
  const length = UI.btn(
    'Longer sentence',
    () => {
      longer = !longer;
      length.textContent = longer ? 'Shorter sentence' : 'Longer sentence';
      draw(true);
    },
    'ghost',
  );
  UI.add(f.body, [
    paths,
    h(
      'div.pub-actions',
      length,
      UI.btn('Replay', () => draw(true), 'ghost'),
    ),
  ]);
  UI.add(f.side, [diagram, tiles, ruler, counts]);
  draw();
};

type Size = 'base' | 'big' | 'ours';

export const stack: Visual = (host) => {
  const f = UI.fig(host, { do: 'Switch between the paper’s models and ours', tag: 'Published sizes' });
  const ours = { layers: 1, heads: LM.NH, width: LM.D, params: model().n };
  const sizes = { ...TABLE_3_SIZES, ours };
  const drawing = s('svg', { class: 'chart pub-stack', width: '100%', viewBox: '0 0 320 142', role: 'img' });
  const strip = h('div.depth-closer.pub-ops');
  const math = h('div.depth-full.pub-readout');
  let width = 63;

  const draw = (v: Size): void => {
    const m = sizes[v];
    const paper = v !== 'ours';
    const tower = (x: number, reader: boolean): SVGGElement => {
      const layers = range(m.layers).map((i) =>
        s('rect', { x: -0.5, y: 25 + i * 14, width: 1, height: 12, rx: 0.025, class: 'stack-layer' }),
      );
      const heads = range(m.heads - 1).map((i) => {
        const split = (i + 1) / m.heads - 0.5;
        return s('line', { x1: split, x2: split, y1: 25, y2: 37, class: 'ax' });
      });
      return s(
        'g',
        {},
        s('g', { class: 'tower', transform: `translate(${x} 0) scale(${width} 1)` }, layers, heads),
        s('text', { x, y: 13, 'text-anchor': 'middle' }, `${reader ? 'Reader' : 'Writer'} · ${m.layers}`),
        s('text', { x, y: 131, 'text-anchor': 'middle' }, reader ? 'Full input' : 'Masked output'),
      );
    };
    const rx = 74;
    const wx = paper ? 246 : 160;
    const target = v === 'big' ? 126 : v === 'base' ? 63 : 40;
    const link = s('path', { class: 'pub-link' });
    drawing.setAttribute('viewBox', paper ? '0 0 320 142' : '0 0 320 78');
    set(
      drawing,
      paper ? tower(rx, true) : null,
      tower(wx, false),
      paper ? link : null,
      paper
        ? s('text', { x: 160, y: 121, 'text-anchor': 'middle' }, 'Input attention')
        : s('text', { x: wx, y: 62, 'text-anchor': 'middle' }, 'Masked output'),
    );
    if (!paper) drawing.querySelector('g > text:last-child')?.remove();
    drawing.setAttribute(
      'aria-label',
      paper
        ? `${m.layers} layers read the full input and feed the writer’s input attention. ${m.layers} layers write with masked attention.`
        : 'One writer layer with masked attention.',
    );
    const span = (w: number): void => {
      drawing
        .querySelectorAll('.tower')
        .forEach((e, i) => e.setAttribute('transform', `translate(${paper && i === 0 ? rx : wx} 0) scale(${w} 1)`));
      link.setAttribute('d', `M${rx + w / 2} 100 H${wx - w / 2} l-5 -4 m5 4 l-5 4`);
    };
    stop?.stop();
    const from = width;
    span(from);
    stop = UI.tween(
      host,
      280,
      (t) => {
        width = from + (target - from) * t;
        span(width);
      },
      () => span(target),
    );
    set(
      strip,

      h('span', paper ? 'Writer · look back → read input → transform' : 'Writer · look back → transform'),
      paper ? h('span', 'Reader · full attention → transform') : null,
    );
    math.textContent = `${m.width} ÷ ${m.heads} = ${m.width / m.heads} per head · ${UI.big(m.params)} parameters · ours ${UI.num(ours.params)}`;
    const summary = `${m.heads} heads share ${UI.num(m.width)} numbers per word in each layer.`;
    const walk = host.closest('.view')?.querySelector('.paper-watch a')?.getAttribute('href');
    const back = walk ? ` <a href="${walk}">Watch a translation</a>.` : '';
    f.say({
      idea: summary + back,
      closer:
        (paper
          ? 'The writer looks back at its own words, then reads the reader’s output.'
          : 'Our single layer looks back, then transforms each word.') + back,
      full: (paper ? `About ${UI.big(m.params / ours.params)} times our model’s parameters.` : summary) + back,
    });
  };
  let stop: ReturnType<typeof UI.tween> | undefined;
  UI.add(f.body, [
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
  ]);
  UI.add(f.side, [drawing, strip, math, note('Table 3 of the paper and our model.')]);
  draw('base');
};

export const results: Visual = (host) => {
  const f = UI.fig(host, { do: 'Compare a Transformer with the prior leader', tag: 'Published results' });
  const box = h('div');
  const key = h('div.depth-closer.pub-key');
  const math = h('div.depth-full.pub-readout');
  let pair: Pair = 'de';
  let size: 'base' | 'big' = 'big';
  let prev: SVGCircleElement | undefined;

  const draw = (animate = false): void => {
    const pts = TABLE_2.flatMap((m) => {
      const p = m[pair];
      return p ? [{ name: m.name, kind: m.kind, ...p }] : [];
    });
    const selected = pts.find((p) => p.kind === size)!;
    const ranked = pts.filter((p) => p.kind === 'one' || p.kind === 'several');
    const prior = ranked.reduce((best, p) => (p.bleu > best.bleu ? p : best));
    const de = pair === 'de';
    const full = depth() === 3;
    const closer = depth() >= 2;
    const ch = UI.chart({
      w: 320,
      h: 146,
      pl: 34,
      pb: 26,
      x: [18, 21.4],
      y: de ? [23, 29] : [37, 43],
      yt: de ? [24, 26, 28] : [38, 40, 42],
      xt: [18, 19, 20, 21],
      xf: (n) => '10' + (n === 18 ? '¹⁸' : n === 19 ? '¹⁹' : n === 20 ? '²⁰' : '²¹'),
      label: `English to ${de ? 'German' : 'French'} BLEU and training cost. ${selected.name} scores ${selected.bleu}, ${prior.name} scores ${prior.bleu}.`,
    });
    const at = (p: typeof selected): readonly [number, number] => [Math.log10(p.cost!), p.bleu];
    const [a, b] = at(selected);
    const [c, d] = at(prior);
    ch.line(
      [
        [a, b],
        [c, d],
      ],
      'pub-link',
    );
    if (full) {
      ch.line(
        [
          [18, b],
          [a, b],
          [a, de ? 23 : 37],
        ],
        'pub-guide',
      );
      ch.line(
        [
          [18, d],
          [c, d],
          [c, de ? 23 : 37],
        ],
        'pub-guide',
      );
    }
    const listed = pts.filter((p) => p.cost && (closer || p === selected || p === prior));
    const marker = (p: typeof selected): void => {
      const [x, y] = at(p);
      const cx = ch.sx(x);
      const cy = ch.sy(y);
      const title = s('title', {}, `${p.name} · ${p.bleu} BLEU · ${p.cost!.toExponential()} operations`);
      if (p === selected) {
        const mark = ch.dot(x, y, 6);
        mark.append(title);
        mark.classList.add('pub-picked');
        if (animate && prev && UI.motion())
          mark.animate(
            [
              { transform: `translate(${Number(prev.getAttribute('cx')) - cx}px, ${Number(prev.getAttribute('cy')) - cy}px)` },
              { transform: 'translate(0)' },
            ],
            { duration: 270, easing: 'ease-out' },
          );
        prev = mark;
      } else if (p.kind === 'several') {
        ch.g.append(s('rect', { class: p === prior ? 'pub-prior' : 'pub-hollow', x: cx - 4, y: cy - 4, width: 8, height: 8 }, title));
      } else {
        const mark = ch.dot(x, y, 3);
        mark.classList.add('pub-hollow');
        mark.append(title);
      }
    };
    listed.filter((p) => p !== selected && p !== prior).forEach(marker);
    marker(prior);
    marker(selected);
    ch.text(a, b, size, 'svgt').setAttribute('dx', '9');
    const leader = ch.text(c, d, 'prior leader', 'svgt', 'end');
    leader.setAttribute('dx', '-9');
    leader.setAttribute('dy', de ? '10' : '4');
    set(box, ch.el);
    const { x: lx, y: ly, width: lw, height: lh } = leader.getBBox();
    leader.before(
      s('rect', {
        x: lx - 2,
        y: ly - 1,
        width: lw + 4,
        height: lh + 2,
        rx: 2,
        fill: 'var(--panel)',
      }),
    );
    key.textContent = '□ Ensemble · ○ Single system';
    math.textContent = `${b} − ${d} = ${signed(b - d)} BLEU · ${(selected.cost! / prior.cost!).toPrecision(2)}× the prior leader’s cost`;
    const summary = `In ${de ? 'German' : 'French'}, ${size} scores ${b > d ? 'higher' : 'lower'} at <b>${b}</b> BLEU. The ${prior.name} scored <b>${d}</b>.`;
    f.say({
      idea: summary,
      closer: `Each cost tick is ten times the work. ${prior.name} led the earlier systems.`,
      full: `${size === 'big' ? 'Big' : 'Base'} scored <b>${b}</b> vs. ${prior.name}’s <b>${d}</b>.`,
    });
  };
  UI.add(f.body, [
    UI.seg<Pair>(
      [
        ['de', 'English → German'],
        ['fr', 'English → French'],
      ],
      pair,
      (next) => {
        pair = next;
        draw(true);
      },
      { label: 'Language pair' },
    ),
    UI.seg<'base' | 'big'>(
      [
        ['base', 'Paper, base'],
        ['big', 'Paper, big'],
      ],
      size,
      (next) => {
        size = next;
        draw(true);
      },
      { label: 'Transformer size' },
    ),
  ]);
  UI.add(f.side, [box, key, math, note('Table 2 · BLEU ↑ · training operations →')]);
  host.querySelector('.fig-say')!.addEventListener('learn-depth', () => draw());
  draw();
};

export const headcount: Visual = (host) => {
  const f = UI.fig(host, { do: 'Divide the same budget among more heads', tag: 'Published results' });
  const width = TABLE_3_SIZES.base.width;
  const best = Math.max(...TABLE_3_HEADS.map(([, v]) => v));
  const strip = h('div.pub-split', { 'aria-hidden': 'true' });
  const cap = h('div.pub-readout');
  const math = h('div.depth-full.pub-readout');
  const ch = UI.chart({
    w: 320,
    h: 112,
    pl: 32,
    x: [-0.2, 4.25],
    y: [24.65, 26.15],
    yt: [25, 25.5, 26],
    xt: [0, 1, 2, 3, 4],
    xf: (i) => TABLE_3_HEADS[i][0],
    label: 'Development BLEU by head count. ' + TABLE_3_HEADS.map(([n, v]) => `${n} heads scored ${v}`).join('. '),
  });
  ch.el.classList.add('depth-closer');
  const points = TABLE_3_HEADS.map(([, v], i) => ch.dot(i, v, 4));
  const mark = ch.dot(2, best, 7);
  mark.classList.add('pub-picked');
  const value = ch.text(0, 0, '', 'svgt', 'middle');
  let anim: Animation | undefined;
  let old: readonly [number, number] | undefined;

  const draw = (k: number, animate = false): void => {
    const [n, v] = TABLE_3_HEADS[k];
    set(
      strip,
      range(n).map(() => h('i')),
    );
    anim?.cancel();
    if (animate && UI.motion()) anim = strip.animate([{ opacity: 0.45 }, { opacity: 1 }], 220);
    const x = ch.sx(k);
    const y = ch.sy(v);
    mark.setAttribute('cx', String(x));
    mark.setAttribute('cy', String(y));
    value.setAttribute('x', String(x));
    value.setAttribute('y', String(y - 11));
    value.textContent = v.toFixed(1);
    mark.getAnimations().forEach((animation) => animation.cancel());
    if (animate && old && UI.motion())
      mark.animate([{ transform: `translate(${old[0] - x}px, ${old[1] - y}px)` }, { transform: 'translate(0)' }], {
        duration: 260,
        easing: 'ease-out',
      });
    old = [x, y];
    points.forEach((p, i) => p.classList.toggle('pub-hollow', i !== k));
    cap.textContent = `${width} numbers · ${n} ${n === 1 ? 'head' : 'heads'} · ${v.toFixed(1)} BLEU`;
    math.textContent = `${width} ÷ ${n} = ${width / n} per head · ${signed(v - best, 1)} BLEU from best`;
    f.say({
      idea: `${n === 1 ? 'One head takes' : n + ' heads share'} the same <b>${width}</b> numbers and score${n === 1 ? 's' : ''} <b>${v.toFixed(1)}</b> BLEU.`,
      closer: 'Eight and sixteen heads tie for the best score. These are the five settings tested.',
      full: 'Divide the width by the number of heads to get the number of entries in each head’s key and value.',
    });
  };
  const sl = UI.slider({
    label: 'Heads',
    min: 0,
    max: TABLE_3_HEADS.length - 1,
    value: 2,
    fmt: (k) => TABLE_3_HEADS[k][0],
    on: (k) => {
      input.setAttribute('aria-valuetext', TABLE_3_HEADS[k][0] + ' heads');
      draw(k, true);
    },
  });
  const input = sl.el.querySelector('input')!;
  input.setAttribute('aria-valuetext', '8 heads');
  const stops = h(
    'div.pub-stops',
    { 'aria-hidden': 'true' },
    TABLE_3_HEADS.map(([n]) => h('span', n)),
  );
  UI.add(f.body, [sl.el, stops, strip, cap]);
  UI.add(f.side, [ch.el, math, note('Table 3 · newstest2013 development BLEU.')]);
  draw(2);
};

// Section 3.5 (paper). Pair i uses sin and cos of position divided by 10000 ** (2i / d).
const divisor = (i: number): number => waveDivisor(i, LM.D);

export const waves: Visual = (host) => {
  const f = UI.fig(host, { do: 'Move the word and switch wave pairs', tag: 'Real maths' });
  const end = 50;
  const ch = UI.chart({
    w: 320,
    h: 122,
    pl: 25,
    x: [0, end],
    y: [-1.1, 1.1],
    xt: [0, 25, end],
    yt: [-1, 0, 1],
    label: 'Sine and cosine of the selected stamp pair from position 0 to 50.',
  });
  const cells = range(LM.D).map(() => h('i'));
  const readings = h('div.pub-readout');
  const math = h('div.depth-full.pub-readout');
  const orbit = s('svg', { class: 'pub-orbit', viewBox: '0 0 88 90', role: 'img' });
  const horizontal = s('line', { class: 'pub-cos' });
  const vertical = s('line', { class: 'pub-guide' });
  const hand = s('line', { class: 'pub-link', x1: 44, y1: 44 });
  const sineMark = s('circle', { class: 'pub-picked', r: 3 });
  const cosineMark = s('rect', { class: 'pub-picked', width: 6, height: 6 });
  orbit.append(
    s('circle', { class: 'pub-hollow', cx: 44, cy: 44, r: 34 }),
    s('path', { class: 'pub-guide', d: 'M10 44 H78 M44 10 V78' }),
    horizontal,
    vertical,
    hand,
    sineMark,
    cosineMark,
  );
  const reading = (value: number): string => (value > 0 ? '+' : '') + signedNumber(value);
  const points = (line: SVGLineElement, x1: number, y1: number, x2: number, y2: number): void => {
    Object.entries({ x1, y1, x2, y2 }).forEach(([attr, value]) => line.setAttribute(attr, String(value)));
  };
  let hair: SVGLineElement;
  let dots: [SVGCircleElement, SVGRectElement];
  let pair = 0;
  const funcs = [Math.sin, Math.cos];
  const wave = (): void => {
    ch.clear();
    funcs.forEach((fn, i) =>
      ch.line(
        range(end * 5 + 1).map((k) => [k / 5, fn(k / (5 * divisor(pair)))]),
        i ? 'pub-cos' : 'pub-link',
      ),
    );
    hair = s('line', { class: 'pub-guide', y1: ch.sy(1), y2: ch.sy(-1) });
    ch.g.append(hair);
    dots = [ch.dot(0, 0, 4), s('rect', { width: 8, height: 8 })];
    for (const el of dots) {
      el.classList.add('pub-picked');
      ch.g.append(el);
    }
    cells.forEach((cell, i) => cell.classList.toggle('chosen', i >> 1 === pair));
  };
  const draw = (pos: number): void => {
    const { divisor: div, angle, sine: sin, cosine: cos } = stampPair(pos, pair, LM.D);
    const ox = 44 + cos * 34;
    const oy = 44 - sin * 34;
    points(hand, 44, 44, ox, oy);
    points(horizontal, ox, 44, ox, oy);
    points(vertical, 44, oy, ox, oy);
    sineMark.setAttribute('cx', '44');
    sineMark.setAttribute('cy', String(oy));
    cosineMark.setAttribute('x', String(ox - 3));
    cosineMark.setAttribute('y', '41');
    orbit.setAttribute('aria-label', `A point on a circle. Vertical sine ${reading(sin)}, horizontal cosine ${reading(cos)}.`);
    const x = ch.sx(pos);
    hair.setAttribute('x1', String(x));
    hair.setAttribute('x2', String(x));
    dots[0].setAttribute('cx', String(x));
    dots[0].setAttribute('cy', String(ch.sy(sin)));
    dots[1].setAttribute('x', String(x - 4));
    dots[1].setAttribute('y', String(ch.sy(cos) - 4));
    const first = pair * 2 + 1;
    set(readings, h('span', `○ Sine ${reading(sin)}`), h('span', `□ Cosine ${reading(cos)}`));
    math.textContent = `Pair ${pair} → divisor ≈ ${signedNumber(div)} → ${pos} ÷ ${signedNumber(div)} ≈ ${signedNumber(angle, 3)} rad`;
    f.say({
      idea: `At place <b>${pos}</b>, the two waves give <b>${signed(sin)}</b> and <b>${signed(cos)}</b>.`,
      closer: `Sine fills cell <b>${first}</b> and cosine fills cell <b>${first + 1}</b> of this ${LM.D}-number stamp.`,
      full: `Formula indices ${2 * pair} and ${2 * pair + 1} are cells ${first} and ${first + 1}. Both read the same angle.`,
    });
  };
  const sl = UI.slider({ label: 'Place in the sentence', min: 0, max: end, value: 3, on: draw });
  UI.add(f.body, [
    UI.seg(
      [
        [0, 'Fast pair'],
        [2, 'Slow pair'],
        [LM.D / 2 - 1, 'Slowest'],
      ],
      0,
      (next) => {
        pair = next;
        wave();
        draw(sl.value);
      },
      { label: 'Wave pair' },
    ),
    sl.el,
  ]);
  UI.add(f.side, [
    h('div.pub-wave-plots', orbit, ch.el),
    readings,
    h('div.depth-closer.pub-cells', { role: 'img', 'aria-label': 'Position stamp cells' }, cells),
    math,
    note(`Section 3.5 at width ${LM.D}. Our toy model learns its stamps.`),
  ]);
  wave();
  draw(sl.value);
};

// Abstract, arXiv 1706.03762 version 7.
const CLAIM =
  'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.';
const PLAIN =
  'The authors built a design for a model called the Transformer. Words share information by looking directly at words. It replaces handing a note along and sliding a small window.';
const TERMS = [
  [
    'network architecture',
    'design for a model',
    'Read → write',
    'The reader encodes the input and the writer generates the translation.',
    'Section 3.1 describes the two stacks and their connection.',
  ],
  [
    'attention mechanisms',
    'looking directly at words',
    'Direct links',
    'The selected word blends information from the words it can see.',
    'Section 3.2 gives the rule for weighing the visible words.',
  ],
  [
    'recurrence',
    'handing a note along',
    'One hand-over at a time',
    'A distant word’s information goes through the intervening positions.',
    'Table 1 compares the longest path through a recurrent layer and a self-attention layer.',
  ],
  [
    'convolutions',
    'sliding a small window',
    'Local window',
    'A small window reads a few neighbours at each position.',
    'Section 4 compares how layers extend the reach of a local window.',
  ],
];

export const abstract: Visual = (host) => {
  const f = UI.fig(host, { do: 'Tap a phrase to see what it describes', tag: 'From the abstract', say: 'right' });
  const drawing = s('svg', { class: 'chart pub-term-diagram', width: '100%', viewBox: '0 0 320 67', role: 'img' });
  const mechanism = h('p.note');
  const btns: HTMLButtonElement[][] = [];

  const pick = (k: number, animate = false): void => {
    selected = k;
    const [term, plain, label, how, where] = TERMS[k];
    for (const group of btns) group.forEach((e, i) => e.setAttribute('aria-pressed', String(i === k)));
    const x = (i: number): number => 40 + 60 * i;
    const routes =
      k === 1
        ? range(4).map((i) => [i, 4])
        : k === 2
          ? range(4).map((i) => [i, i + 1])
          : [
              [1, 2],
              [3, 2],
            ];
    const edges = routes.map(([a, b]) =>
      s('path', { d: `M${x(a)} 47 Q${(x(a) + x(b)) / 2} ${k === 1 ? 27 - (b - a) * 11 : 18} ${x(b)} 47`, class: 'pub-link' }),
    );
    const level = depth();
    const height = level === 3 ? 104 : level === 2 ? 85 : 67;
    drawing.setAttribute('viewBox', `0 0 320 ${height}`);
    drawing.setAttribute('aria-label', label);
    set(
      drawing,
      s('text', { x: 160, y: 12, 'text-anchor': 'middle' }, label),
      k === 0
        ? s(
            'g',
            {},
            s('rect', { class: 'pub-hollow', x: 69, y: 26, width: 68, height: 30, rx: 7 }),
            s('rect', { class: 'pub-picked', x: 183, y: 26, width: 68, height: 30, rx: 7 }),
            s('text', { x: 103, y: 46, 'text-anchor': 'middle' }, 'Reader'),
            s('text', { class: 'on-mark', x: 217, y: 46, 'text-anchor': 'middle' }, 'Writer'),
            s('path', { class: 'pub-link', d: 'M137 41 H183 l-5 -4 m5 4 l-5 4' }),
          )
        : s(
            'g',
            {},
            k === 3 ? s('rect', { class: 'pub-guide', x: 78, y: 21, width: 164, height: 36, rx: 6 }) : null,
            edges,
            range(5).map((i) => s('circle', { cx: x(i), cy: 47, r: 7, class: i === (k === 3 ? 2 : 4) ? 'pub-picked' : 'pub-hollow' })),
          ),
    );
    if (level >= 2) {
      const labels = [
        ['English words', 'Context', 'German prefix'],
        ['Available keys', 'Selected query'],
        ['First word', 'Intermediate states', 'Last word'],
        ['Outside window', 'Centre word', 'Outside window'],
      ][k];
      labels.forEach((caption, i) =>
        drawing.append(
          s(
            'text',
            {
              x: labels.length === 2 ? [88, 244][i] : [57, 160, 266][i],
              y: 74,
              'text-anchor': 'middle',
            },
            caption,
          ),
        ),
      );
    }
    if (level === 3) {
      const specific = [
        'Reader K and V → writer attention',
        'Compare scores → blend values',
        'Each state consumes the previous state',
        'Extra layers extend the window’s reach',
      ][k];
      drawing.append(s('text', { x: 160, y: 96, 'text-anchor': 'middle' }, specific));
      const fullRoutes = ['M103 61 v19 H217 v-19', 'M40 56 v24 H280 v-24', 'M40 54 v28 h240 v-28', 'M40 54 v26 h240 v-26'];
      drawing.append(s('path', { d: fullRoutes[k], class: 'pub-guide' }));
    }
    if (animate && UI.motion())
      drawing.querySelectorAll('.pub-link').forEach((edge) => {
        edge.setAttribute('pathLength', '1');
        edge.animate({ strokeDasharray: ['1 1', '1 1'], strokeDashoffset: [1, 0] }, 260);
      });
    mechanism.textContent = how;
    mechanism.hidden = level !== 2;
    f.say({ idea: `<b>${term}</b> means ${plain} here.`, closer: `The paper calls this “${term}”.`, full: where });
  };

  const wording = (usePlain: boolean): HTMLElement => {
    const para = h('div.pad', usePlain ? { hidden: true } : null);
    const sentence = h(usePlain ? 'p.aq-plain' : 'p.aq-q');
    let rest = usePlain ? PLAIN : '“' + CLAIM + '”';
    const group = TERMS.map(([quoted, plain], i) => {
      const term = usePlain ? plain : quoted;
      const [before, after] = rest.split(term);
      const button = h('button.aq-term', { type: 'button', onclick: () => pick(i, true) }, term);
      sentence.append(before, button);
      rest = after;
      return button;
    });
    sentence.append(rest);
    btns.push(group);
    para.append(h('div.note', usePlain ? 'Our paraphrase' : 'Quotation'), sentence);
    return para;
  };
  const paper = wording(false);
  const plain = wording(true);
  UI.add(f.body, [
    UI.seg(
      [
        ['paper', 'The paper’s words'],
        ['plain', 'Plain words'],
      ],
      'paper',
      (v) => {
        paper.hidden = v === 'plain';
        plain.hidden = v === 'paper';
      },
      { label: 'Wording' },
    ),
    paper,
    plain,
  ]);
  UI.add(f.side, [drawing, mechanism]);
  let selected = 0;
  host.querySelector('.fig-say')?.addEventListener('learn-depth', () => pick(selected));
  pick(0);
};
