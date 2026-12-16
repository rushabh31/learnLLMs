/**
 * Visuals for the lesson "see": how a language model reads pictures.
 * 'patches' and 'mm' are illustrations; the matching game inside 'clip' is computed for real.
 */
import * as LM from '@/model/engine';
import { UI, h, s, set, pct, type Attrs, type Child, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';

/* ---------- the picture every visual here uses ---------- */

/** A 16 × 16 pixel cat: '#' is a black pixel, '.' is a yellow one. */
export const CAT = [
  '................',
  '..#..........#..',
  '..##........##..',
  '..###......###..',
  '..############..',
  '..############..',
  '..##..####..##..',
  '..##..####..##..',
  '..############..',
  '..#####..#####..',
  '..############..',
  '..###.#..#.###..',
  '...##.####.##...',
  '....########....',
  '................',
  '................',
];

/** The pixel at row r, column c: 1 for black, 0 for yellow. */
export const pix = (r: number, c: number): number => (CAT[r][c] === '#' ? 1 : 0);

/** One patch drawn as a small picture: a yellow square with the black pixels on top. */
export function patchEl(r0: number, c0: number, n: number, tag: 'span' | 'button' = 'span', attrs: Attrs | null = null): HTMLElement {
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (pix(r0 + r, c0 + c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    }
  }
  const e = h(tag, attrs);
  e.appendChild(
    s(
      'svg',
      { class: 'pic', viewBox: '0 0 ' + n + ' ' + n, 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' },
      s('rect', { class: 'bg', width: n, height: n }),
      s('path', { class: 'fg', d }),
    ),
  );
  return e;
}

/** A fixed table that turns a patch's pixel list into 16 numbers (in a real model this table is learned). */
const projTable = ((): number[] => {
  const r = LM.rng(5);
  const t: number[] = [];
  for (let i = 0; i < 16 * 64; i++) t.push(LM.randn(r));
  return t;
})();

/** The vector of the n × n patch whose top-left pixel is (r0, c0). */
export function patchVec(r0: number, c0: number, n: number): number[] {
  const v: number[] = [];
  for (let j = 0; j < 16; j++) {
    let a = 0;
    let i = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++, i++) {
        a += (pix(r0 + r, c0 + c) - 0.4) * projTable[j * 64 + i];
      }
    }
    v.push(a / Math.sqrt(n * n));
  }
  return v;
}

/* ---------- clip: pictures and captions trained onto one map ---------- */

/** The four picture and caption pairs. */
const CLIP_NAMES = ['cat', 'dog', 'bird', 'fish'];
const CLIP_COLOURS = ['var(--who)', 'var(--where)', 'var(--does)', 'var(--food)'];
/** Training steps in one run. */
const CLIP_STEPS = 140;

/* ---------- mm: a question about a picture ---------- */

const MM_QUESTION = ['what', 'animal', 'is', 'this', '?'];
const MM_ANSWER = ['a', 'cat'];
/** Illustrative attention of each answer word over [4 patches, 5 question words]. */
const MM_ATTENTION = [
  [0.05, 0.05, 0.03, 0.03, 0.16, 0.34, 0.1, 0.14, 0.1],
  [0.3, 0.3, 0.14, 0.12, 0.02, 0.08, 0.01, 0.02, 0.01],
];

export default defineVisuals({
  patches: (host) => {
    const f = UI.fig(host, { do: 'Cut the picture up, then tap a patch', tag: 'sketch', say: 'right', cols: '1.15fr 1fr' });
    let opening: Loop | null = null;
    /** patches per side: 1, 2 or 4 */
    let per = 4;
    /** index of the selected patch */
    let sel = 5;
    const grid = h('div.patches.sq');
    const detail = h('div.pad');

    const draw = (): void => {
      const n = 16 / per;
      grid.style.gridTemplateColumns = 'repeat(' + per + ', 1fr)';
      grid.style.setProperty('--pg', per === 1 ? '0px' : '5px');
      const cells: HTMLElement[] = [];
      for (let r = 0; r < per; r++) {
        for (let c = 0; c < per; c++) {
          const i = r * per + c;
          cells.push(
            patchEl(r * n, c * n, n, 'button', {
              type: 'button',
              cls: i === sel && per > 1 ? 'sel' : '',
              'aria-label': 'Patch ' + (i + 1),
              onclick: () => {
                sel = i;
                draw();
              },
            }),
          );
        }
      }
      set(grid, cells);

      if (per === 1) {
        set(
          detail,
          h('p.note', 'One picture: 16 × 16 = 256 pixels. To the computer each pixel is just a number, here 0 for yellow and 1 for black.'),
        );
        f.say('A transformer wants a line of vectors, not a square of pixels. So first, cut the picture into patches.');
        return;
      }

      const r0 = Math.floor(sel / per) * n;
      const c0 = (sel % per) * n;
      const list: number[] = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) list.push(pix(r0 + r, c0 + c));
      }
      const pixelRows = Array.from({ length: n }, (_, r) => list.slice(r * n, (r + 1) * n).join(' ')).join('\n');
      set(
        detail,
        h('div.pad-h', h('span', 'Patch ' + (sel + 1) + ' of ' + per * per), h('span', 'its vector: 16 numbers')),
        h(
          'div.row',
          { style: { 'align-items': 'center', gap: '10px' } },
          patchEl(r0, c0, n, 'span', {
            style: {
              display: 'block',
              width: '48px',
              border: '1.5px solid var(--ink)',
              'border-radius': '4px',
              overflow: 'hidden',
              'flex-shrink': '0',
              'line-height': '0',
            },
          }),
          h('span.op', '→'),
          h(
            'span.mono',
            { style: { 'font-size': n > 4 ? '11px' : '12.5px', 'white-space': 'pre', 'line-height': n > 4 ? '1.05' : '1.35' } },
            pixelRows,
          ),
        ),
        h('div.mt', UI.vec(patchVec(r0, c0, n), 'x', { cw: 12 })),
      );
      f.say(
        'A table turns each patch’s ' +
          n * n +
          ' pixel numbers into a vector, like a word’s. The picture is now <b>' +
          per * per +
          ' tokens</b>.' +
          (per === 4 ? ' Real patches are 16 × 16 pixels, on much larger photos.' : ''),
      );
    };

    const choose = UI.seg<number>(
      [
        [1, 'Whole picture'],
        [2, '4 patches'],
        [4, '16 patches'],
      ],
      per,
      (v) => {
        per = v;
        sel = v === 2 ? 0 : 5;
        draw();
        // the picture comes apart: the gaps open from nothing
        opening?.stop();
        if (v > 1) opening = UI.tween(host, 450, (t) => grid.style.setProperty('--pg', 5 * t + 'px'));
      },
      { label: 'How to cut' },
    );
    UI.add(f.body, [choose, h('div.mt', grid)]);
    f.side.appendChild(detail);
    draw();
  },

  clip: (host) => {
    const f = UI.fig(host, { do: 'Train pictures and captions onto one map', tag: 'Real maths', cols: '2.4fr 1fr' });
    /** 16 numbers: x, y of the 4 pictures, then x, y of the 4 captions */
    let P: number[] = [];
    /** training steps taken so far */
    let k = 0;
    let loop: Loop | null = null;
    let seed = 8;
    const W = 210;
    const H = 190;
    const svg = s('svg', {
      viewBox: `0 0 ${W} ${H}`,
      width: '100%',
      role: 'img',
      'aria-label': 'Pictures and captions as points on a map',
    });
    const grid = h('div.grid', { style: { 'grid-template-columns': 'auto repeat(4, minmax(0, 1fr))' } });
    const go = UI.btn('Train', () => run(), 'go');

    // closeness on the map is the score: the nearer a caption, the better the match
    const sims = (p: number[]): number[][] =>
      CLIP_NAMES.map((_, i) =>
        CLIP_NAMES.map((__, j) => -1.5 * (Math.pow(p[i * 2] - p[8 + j * 2], 2) + Math.pow(p[i * 2 + 1] - p[9 + j * 2], 2))),
      );

    /** How badly the pictures and captions are matched: each picture should pick its caption, and each caption its picture. */
    const loss = (p: number[]): number => {
      const S = sims(p);
      let L = 0;
      for (let i = 0; i < 4; i++) {
        L -= Math.log(LM.softmax(S[i], 1)[i]);
        L -= Math.log(
          LM.softmax(
            S.map((r) => r[i]),
            1,
          )[i],
        );
      }
      return L / 8;
    };

    /** One training step: measure the slope for each of the 16 numbers by nudging it, then step downhill. */
    const step = (): void => {
      const g = new Array<number>(16);
      const e = 1e-4;
      for (let i = 0; i < 16; i++) {
        const o = P[i];
        P[i] = o + e;
        const a = loss(P);
        P[i] = o - e;
        const b = loss(P);
        P[i] = o;
        g[i] = (a - b) / (2 * e);
      }
      for (let i = 0; i < 16; i++) P[i] = UI.clamp(P[i] - 0.25 * g[i], -1.9, 1.9);
      k++;
    };

    const draw = (): void => {
      const X = (v: number): number => W / 2 + v * 47;
      const Y = (v: number): number => H / 2 - v * 42;
      const kids: SVGElement[] = [];
      for (let i = 0; i < 4; i++) {
        kids.push(
          s('line', {
            x1: X(P[i * 2]),
            y1: Y(P[i * 2 + 1]),
            x2: X(P[8 + i * 2]),
            y2: Y(P[9 + i * 2]),
            stroke: CLIP_COLOURS[i],
            'stroke-width': 2,
            'stroke-dasharray': '4 4',
          }),
        );
      }
      // circles under squares, labels on top; each label takes the first side of its circle where it sits on nothing
      type Box = readonly [number, number, number, number];
      const hit = (p: Box, q: Box): boolean => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
      const at = [0, 1, 2, 3].map((i) => ({ x: X(P[i * 2]), y: Y(P[i * 2 + 1]), tx: X(P[8 + i * 2]), ty: Y(P[9 + i * 2]) }));
      const taken: Box[] = at.flatMap((q): Box[] => [
        [q.x - 15, q.y - 15, q.x + 15, q.y + 15],
        [q.tx - 8, q.ty - 8, q.tx + 8, q.ty + 8],
      ]);
      // the dotted lines count too, but less: a point every few pixels along each one
      const dashes: Box[] = [];
      for (const q of at) {
        const n = Math.ceil(Math.hypot(q.tx - q.x, q.ty - q.y) / 4);
        for (let j = 1; j < n; j++) {
          const px = q.x + ((q.tx - q.x) * j) / n;
          const py = q.y + ((q.ty - q.y) * j) / n;
          dashes.push([px - 1, py - 1, px + 1, py + 1]);
        }
      }
      at.forEach((q, i) => {
        kids.push(s('circle', { cx: q.tx, cy: q.ty, r: 5, fill: 'var(--card)', stroke: CLIP_COLOURS[i], 'stroke-width': 3 }));
      });
      at.forEach((q, i) => {
        kids.push(
          s('rect', {
            x: q.x - 13,
            y: q.y - 13,
            width: 26,
            height: 26,
            rx: 5,
            fill: CLIP_COLOURS[i],
            stroke: 'var(--ink)',
            'stroke-width': 1.5,
          }),
        );
      });
      at.forEach((q, i) => {
        const label = '“' + CLIP_NAMES[i] + '”';
        const w = label.length * 7.4;
        // above or below, a label near the edge slides sideways to stay on the map
        const cx = UI.clamp(q.tx, w / 2 + 3, W - w / 2 - 3);
        // right, left, above, below; then the same again further out
        const all = [9, 24, 40].flatMap((d): { box: Box; x: number; y: number; anchor: string }[] => [
          { box: [q.tx + d, q.ty - 9, q.tx + d + w, q.ty + 7], x: q.tx + d, y: q.ty + 4, anchor: 'start' },
          { box: [q.tx - d - w, q.ty - 9, q.tx - d, q.ty + 7], x: q.tx - d, y: q.ty + 4, anchor: 'end' },
          { box: [cx - w / 2, q.ty - d - 16, cx + w / 2, q.ty - d], x: cx, y: q.ty - d - 3, anchor: 'middle' },
          { box: [cx - w / 2, q.ty + d, cx + w / 2, q.ty + d + 16], x: cx, y: q.ty + d + 12, anchor: 'middle' },
        ]);
        const sides = all.filter((c) => c.box[0] >= 2 && c.box[2] <= W - 2 && c.box[1] >= 2 && c.box[3] <= H - 2);
        // the first side that sits on nothing; in a crowd, the side that sits on least
        const hits = (c: (typeof all)[number]): number =>
          100 * taken.filter((t) => hit(c.box, t)).length + dashes.filter((t) => hit(c.box, t)).length;
        const side = (sides.length ? sides : all).reduce((best, c) => (hits(c) < hits(best) ? c : best));
        taken.push(side.box);
        kids.push(s('text', { class: 'svgt', x: side.x, y: side.y, 'text-anchor': side.anchor }, label));
      });
      set(svg, kids);

      const S = sims(P);
      let ok = 0;
      const tableRows = CLIP_NAMES.map((n, i): Child[] => {
        const p = LM.softmax(S[i], 1);
        if (p[i] === Math.max(...p)) ok++;
        return [
          h('span.gh.l', 'pic ' + n),
          p.map((v, j) =>
            h('span.gc' + (i === j ? '.sel' : '') + (v > 0.45 ? '.lit' : ''), { style: { '--a': v.toFixed(3) } }, Math.round(v * 100)),
          ),
        ];
      });
      set(
        grid,
        h('span.gh'),
        CLIP_NAMES.map((n) => h('span.gh', n)),
        tableRows,
      );
      f.say(
        k === 0
          ? 'Squares are pictures, circles are captions, dotted lines join each pair. They start at random: <b>' +
              ok +
              ' of 4</b> right. Press <b>Train</b>.'
          : k < CLIP_STEPS
            ? 'Pulling each picture toward its own caption, and pushing it away from the other three…'
            : ok < 4
              ? 'Nearly: ' + ok + ' of 4 matched. Press <b>Shuffle</b> and train again.'
              : 'Each picture now sits by its caption: <b>' +
                ok +
                ' of 4</b> matched. The cat picture and the word “cat” are neighbours, so a language model can read pictures.',
      );
    };

    const reset = (): void => {
      if (loop) loop.stop();
      const r = LM.rng(seed);
      seed += 5;
      P = [];
      for (let i = 0; i < 16; i++) P.push(UI.clamp(LM.randn(r) * 1.1, -1.9, 1.9));
      k = 0;
      go.disabled = false;
      go.textContent = 'Train';
      draw();
    };

    const run = (): void => {
      if (k >= CLIP_STEPS) reset();
      go.disabled = true;
      go.textContent = 'Training…';
      loop = UI.loop(host, () => {
        step();
        step();
        draw();
        if (k >= CLIP_STEPS) {
          go.disabled = false;
          go.textContent = 'Train again';
          return false;
        }
        return undefined;
      });
      loop.stopped = () => {
        go.disabled = false;
        go.textContent = 'Train';
      };
    };

    UI.add(f.body, [
      h('div.row', go, UI.btn('Shuffle', reset, 'ghost sm')),
      h(
        'div.mt',
        UI.panels([
          ['Map', h('div.pad.sq', svg)],
          ['Table', h('div.pad.sq', h('div.pad-h', 'Which caption does each picture pick? (%)'), grid)],
        ]),
      ),
    ]);
    reset();
  },

  mm: (host) => {
    const f = UI.fig(host, { do: 'Tap a word of the answer to see where it looks', tag: 'sketch' });
    /** index of the selected answer word */
    let sel = 1;
    let drawing: Loop | null = null;
    // answer words on top, then a strip of lines, then the four picture tokens in fixed columns, so no measuring is needed
    const answers = h('div.toks.answers');
    const links = s('svg', { class: 'links', viewBox: '0 0 400 30', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const pics = h('div.toks.pics');
    const row = h('div.toks.qs');

    const draw = (): void => {
      const a = MM_ATTENTION[sel];
      const kids: HTMLElement[] = [];
      const lines = a.slice(0, 4).map((v, i) =>
        s('line', {
          x1: sel ? 300 : 100,
          y1: 0,
          x2: 50 + i * 100,
          y2: 30,
          'stroke-width': (1 + v * 12).toFixed(1),
        }),
      );
      set(links, lines);
      drawing?.stop();
      drawing = UI.tween(host, 400, (t) =>
        lines.forEach((l) => {
          l.setAttribute('x2', String(Number(l.getAttribute('x1')) + (50 + lines.indexOf(l) * 100 - Number(l.getAttribute('x1'))) * t));
          l.setAttribute('y2', String(30 * t));
        }),
      );
      const picKids: HTMLElement[] = [];
      // the 4 picture tokens
      for (let i = 0; i < 4; i++) {
        const style: Record<string, string> = { padding: '4px', '--a': '0' };
        if (a[i] > 0.1) {
          style['box-shadow'] =
            '0 0 0 2px var(--paper), 0 0 0 5px color-mix(in srgb, var(--mark) ' +
            Math.round(Math.min(1, a[i] * 3.2) * 100) +
            '%, transparent)';
        }
        picKids.push(
          h(
            'span.tok',
            h(
              'span.w',
              { style },
              patchEl(Math.floor(i / 2) * 8, (i % 2) * 8, 8, 'span', { style: { display: 'block', width: '44px', 'line-height': '0' } }),
            ),
            h('span.s', pct(a[i])),
          ),
        );
      }
      // the 5 question words
      MM_QUESTION.forEach((w, i) => {
        kids.push(
          h(
            'span.tok.k-glue' + (a[4 + i] > 0.3 ? '.lit' : ''),
            h('span.w', { style: { '--a': (0.08 + 0.92 * Math.min(1, a[4 + i] * 2.4)).toFixed(2) } }, w),
            h('span.s', pct(a[4 + i])),
          ),
        );
      });
      set(pics, picKids);
      // the answer words, which can be tapped
      const ansKids: HTMLElement[] = [];
      MM_ANSWER.forEach((w, i) => {
        ansKids.push(
          h(
            'button.tok.k-who' + (sel === i ? '.sel' : ''),
            {
              type: 'button',
              onclick: () => {
                sel = i;
                draw();
              },
              'aria-label': 'Answer word ' + w,
            },
            h('span.w', { style: { background: 'var(--mark)', color: 'var(--on-mark)' } }, w),
            h('span.s', 'answer'),
          ),
        );
      });
      set(answers, ansKids);
      set(row, kids);
      f.say(
        sel === 1
          ? 'To write <b>cat</b>, the model looks mostly at the picture, above all the two patches with the ears. ' +
              'A word is reading a picture, through the same attention that let “the” look back at “cat”.'
          : 'To write <b>a</b>, it looks mostly at the question: “animal” and “this” call for a noun, so “a” comes first. ' +
              'Hardly a glance at the picture.',
      );
    };

    UI.add(f.body, [
      h('div.pad-h', h('span', 'The answer, looking back at 4 picture tokens and 5 word tokens')),
      answers,
      links,
      pics,
      row,
    ]);
    draw();
  },

  'patch-count': (host) => {
    const f = UI.fig(host, { do: 'Slide the patch size and count the tokens', tag: 'Real maths' });
    const SIZES = [1, 2, 4, 8, 16];
    const grid = h('div.patches', { role: 'img' });
    const st = h('div.stat');

    const draw = (i: number): void => {
      const P = SIZES[i];
      const per = 16 / P;
      const { tokens, numbers, looks } = MX.patchCount(16, P, 1);
      const many = (n: number, word: string): string => word + (n === 1 ? '' : 's');
      grid.style.gridTemplateColumns = 'repeat(' + per + ', 1fr)';
      grid.style.setProperty('--pg', P === 16 ? '0px' : P === 1 ? '1px' : '3px');
      grid.setAttribute('aria-label', 'The cat picture cut into patches of ' + P + ' × ' + P + ' pixels');
      set(
        grid,
        Array.from({ length: tokens }, (_, k) => patchEl(Math.floor(k / per) * P, (k % per) * P, P)),
      );
      set(
        st,
        h('div', h('b', UI.num(tokens)), h('span', many(tokens, 'token'))),
        h('div', h('b', numbers), h('span', many(numbers, 'number') + ' in each token')),
        h('div', h('b', UI.num(looks)), h('span', many(looks, 'look') + ' between tokens')),
      );
      f.say(
        'Patches of <b>' +
          P +
          ' × ' +
          P +
          '</b> pixels: <b>' +
          UI.num(tokens) +
          '</b> ' +
          many(tokens, 'token') +
          ' of <b>' +
          numbers +
          '</b> ' +
          many(numbers, 'number') +
          ' each, and <b>' +
          UI.num(looks) +
          '</b> ' +
          many(looks, 'look') +
          ' between them. ' +
          (P <= 2
            ? 'Fine detail, at a steep price in looks.'
            : P >= 8
              ? 'Cheap, but each token blurs a big piece of the cat.'
              : 'The cut used in this lesson.'),
      );
    };

    const sl = UI.slider({
      label: 'Patch size, in pixels',
      min: 0,
      max: 4,
      step: 1,
      value: 2,
      fmt: (i) => SIZES[i] + ' × ' + SIZES[i],
      on: draw,
    });
    f.body.appendChild(sl.el);
    f.side.appendChild(h('div.stack', grid, st));
    draw(2);
  },
});
