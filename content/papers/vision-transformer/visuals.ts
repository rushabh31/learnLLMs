import { UI, h, s, set, type Child, type DepthCopy } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { story, type Beat } from '@/visuals/story';
import { catPatches, catPixels, flattenCatPatch, patchShape, project, rgbShape, transfer, weights } from './maths';
import './figures.css';

const pixelColors = ['var(--paper)', 'var(--deep)', 'var(--ink)', 'var(--ink3)'];
const number = (n: number): string => n.toLocaleString('en-US');
const signed = (n: number): string => String(n).replace('-', '−');

function mosaic(x = 0, y = 0, size = 100) {
  const cell = 100 / catPixels.length;
  return s(
    'svg',
    { x, y, width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': 'true' },
    s('rect', { width: 100, height: 100, fill: pixelColors[0] }),
    catPixels.flatMap((row, j) =>
      [...row].map((color, i) =>
        color === '0' ? null : s('rect', { x: i * cell, y: j * cell, width: cell, height: cell, fill: pixelColors[+color] }),
      ),
    ),
  );
}

/** The lines that cut a square of `size` into `side` by `side`, as one path. */
function cuts(side: number, size: number, x = 0, y = 0): string {
  return Array.from({ length: side + 1 }, (_, i) => {
    const at = (size * i) / side;
    return `M${x + at} ${y}v${size}M${x} ${y + at}h${size}`;
  }).join('');
}

/* ---------- the idea: follow one square into the model ---------- */

/** One patch of the cat: its two-by-two pixels, in a square of `size`. */
function patchTile(index: number, x: number, y: number, size: number, cls = ''): SVGElement {
  return s(
    'g',
    { transform: `translate(${x} ${y})` },
    flattenCatPatch(index).map((color, k) =>
      s('rect', {
        x: ((k % 2) * size) / 2,
        y: (Math.floor(k / 2) * size) / 2,
        width: size / 2,
        height: size / 2,
        fill: pixelColors[color],
      }),
    ),
    s('rect', { class: `vit-tile ${cls}`, width: size, height: size }),
  );
}

/** A list of numbers: four shaded cells and no digits. */
function strip(x: number, y: number, w: number, height: number, gap = 2): SVGElement[] {
  return [0.95, 0.35, 0.65, 0.18].map((shade, k) =>
    s('rect', { class: 'vit-num', x: x + k * (w + gap), y, width: w, height, rx: Math.min(3, w / 5), 'fill-opacity': shade }),
  );
}

const say = (idea: string, closer: string): DepthCopy => ({ idea, closer, full: closer });
const beats: readonly Beat[] = [
  {
    title: 'Cut the picture',
    say: say(
      'The picture is cut into equal squares. Follow the one with the ear.',
      'The picture is cut into equal squares called patches. Follow the one with the ear.',
    ),
  },
  {
    title: 'Square to list',
    say: say(
      'One learned table turns the patch’s colours into a list of numbers, like a word’s.',
      'One learned table makes a list of numbers from the patch’s colours. That list is its <b>patch embedding</b>.',
    ),
  },
  {
    title: 'Say where it was',
    say: say(
      'Each list also carries its place, so the model knows where every square sat.',
      'A learned <b>position embedding</b> is added to each list, so the model knows where every square sat.',
    ),
  },
  {
    title: 'Add a summary token',
    say: say(
      'An extra token gathers what matters from all the patches through attention.',
      'This extra <b>class token</b> gathers what matters from all the patches through attention.',
    ),
  },
  {
    title: 'Read the answer',
    say: say(
      'Only the summary token is read. Its strongest answer is “cat”.',
      'Only the class token is read. These bars are drawn by hand. The course model does not read pictures.',
    ),
  },
];
const shapes = [
  'N = 16 patches',
  'P²C colour values → D numbers',
  'N × D, plus one position each',
  '(N + 1) × D',
  'D numbers → one score per name',
];

/** How much the summary token takes from each patch: invented, strongest at the ears and the face. */
const taken = [0, 1, 1, 0, 0, 0.55, 0.55, 0, 0, 0.2, 0.2, 0, 0, 0, 0, 0];

function reader(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Follow the ear into the model' });
  // a phone on its side gives the drawing much less height, so it is laid out wider there
  const short = matchMedia('(max-height: 480px)');
  const board = story(f, {
    label: 'One square of a cat picture on its way through the model',
    beats,
    draw(stage, i, from) {
      const H = short.matches ? 176 : 240;
      const svg = s('svg', { viewBox: `0 0 330 ${H}` });
      const add = (...kids: Child[]): void => void UI.add(svg, kids);
      const note = (x: number, y: number, copy: string, cls = ''): SVGElement => s('text', { x, y, class: cls }, copy);
      const ear = catPatches.ear;
      let frame: (t: number) => void;
      const token = (filled: boolean): SVGElement =>
        s(
          'g',
          null,
          s('rect', { class: filled ? 'vit-token full' : 'vit-token', x: 5, y: H / 2 - 48, width: 82, height: 62, rx: 12 }),
          filled ? strip(13, H / 2 - 29, 15, 24, 2) : null,
          note(46, H / 2 + 38, 'summary'),
          note(46, H / 2 + 57, 'token'),
        );

      if (i === 0) {
        const size = H - 6;
        const x = (330 - size) / 2;
        const lines = s('path', { class: 'vit-cutline', d: cuts(4, size, x, 3) });
        const look = s('rect', { class: 'vit-look', x: x + size / 4, y: 3, width: size / 4, height: size / 4 });
        add(mosaic(x, 3, size), lines, look);
        frame = (t) => {
          lines.style.opacity = String(Math.min(1, t * 2));
          look.style.opacity = String(Math.max(0, t * 2 - 1));
        };
      } else if (i === 1) {
        const P = 126;
        const y = (H - P - 30) / 2 + 3;
        const cells = strip(188, y + P / 2 - 24, 32, 48, 3);
        add(
          patchTile(ear, 12, y, P, 'look'),
          s('path', { class: 'vit-arrow', d: `M${P + 20} ${y + P / 2}h38m-11 -10l11 10l-11 10` }),
          cells,
          note(12 + P / 2, y + P + 26, 'the patch'),
          note(256, y + P + 26, 'its list'),
        );
        frame = (t) => cells.forEach((cell, k) => (cell.style.opacity = String(UI.clamp(t * 5 - k, 0, 1))));
      } else if (i === 2) {
        const T = 35;
        const row = T + 39;
        const gap = short.matches ? 12 : 30;
        const top = (H - 2 * row - gap) / 2;
        const tiles = Array.from({ length: 16 }, (_, k) => {
          const picked = k === ear;
          return s(
            'g',
            null,
            patchTile(k, 0, 0, T, picked ? 'look' : ''),
            strip(0, T + 3, 8, 12, 1),
            picked ? s('rect', { class: 'vit-badge', x: 3, y: T + 18, width: T - 6, height: 21, rx: 8 }) : null,
            note(T / 2, T + 34, String(k + 1), picked ? 'vit-on-mark' : 'vit-quiet'),
          );
        });
        add(tiles);
        frame = (t) =>
          tiles.forEach((tile, k) => {
            // from its place in the picture to its place in the line
            const [x0, y0] = [83 + (k % 4) * 41, (H - 164) / 2 + Math.floor(k / 4) * 41];
            const [x1, y1] = [4 + (k % 8) * 41, top + Math.floor(k / 8) * (row + gap)];
            tile.setAttribute('transform', `translate(${x0 + (x1 - x0) * t} ${y0 + (y1 - y0) * t})`);
          });
      } else if (i === 3) {
        const c = short.matches ? 39 : 48;
        const x0 = 327 - 4 * c - 12;
        const y0 = (H - 4 * c - 12) / 2;
        const at = (k: number): [number, number] => [x0 + (k % 4) * (c + 4), y0 + Math.floor(k / 4) * (c + 4)];
        const links = taken.flatMap((w, k) => {
          if (!w) return [];
          const [x, y] = at(k);
          return [
            s('line', {
              class: 'vit-link',
              x1: 87,
              y1: H / 2 - 17,
              x2: x + c / 2,
              y2: y + c / 2,
              'stroke-width': 1.5 + w * 4,
              pathLength: 1,
              'stroke-dasharray': 1,
            }),
            s('circle', { class: 'vit-end', cx: x + c / 2, cy: y + c / 2, r: 3 + w * 3 }),
          ];
        });
        const t0 = token(false);
        t0.classList.add('look');
        add(
          taken.map((_, k) => patchTile(k, ...at(k), c)),
          links,
          t0,
        );
        frame = (t) =>
          links.forEach((link) => {
            if (link.matches('line')) link.setAttribute('stroke-dashoffset', String(1 - t));
            else link.style.opacity = String(t > 0.9 ? 1 : 0);
          });
      } else {
        const gap = short.matches ? 50 : 64;
        const answers = [
          ['cat', 146],
          ['dog', 56],
          ['ship', 16],
        ] as const;
        const bars = answers.map(([, width], k) =>
          s('rect', { class: 'vit-score', x: 178, y: H / 2 - 17 + (k - 1) * gap - 12, height: 24, width, rx: 8 }),
        );
        add(
          token(true),
          s('path', { class: 'vit-arrow', d: `M92 ${H / 2 - 17}h20m-9 -9l9 9l-9 9` }),
          s('rect', { class: 'vit-badge', x: 116, y: H / 2 - 17 - gap - 18, width: 56, height: 36, rx: 11 }),
          answers.map(([name], k) => note(144, H / 2 - 11 + (k - 1) * gap, name, k ? 'vit-word' : 'vit-word vit-on-mark')),
          bars,
        );
        frame = (t) => bars.forEach((bar, k) => bar.setAttribute('width', String(answers[k][1] * t)));
      }
      stage.append(svg, h('div.vit-line.depth-full', shapes[i]));
      if (i === from + 1 && from >= 0) UI.tween(stage, 600, frame);
      else frame(1);
    },
  });
  const turn = (): void => {
    if (!host.isConnected) return short.removeEventListener('change', turn);
    board.go(board.at);
  };
  short.addEventListener('change', turn);
}

/* ---------- the obstacle: how many comparisons ---------- */

const captions = {
  32: 'Few patches and little work. But each patch is large, so it mixes cat and background.',
  16: 'A good middle. Each patch holds a small piece of the cat.',
  8: 'Small patches keep the detail apart. The comparisons are sixteen times the middle cut’s.',
};

function grid(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Cut the cat finer or coarser', tag: 'Calculated' });
  const panel = h('div.vit-grid');
  function paint(size: 32 | 16 | 8): void {
    const { side, patches, comparisons, rows, entries } = patchShape(size);
    set(
      panel,
      s(
        'svg',
        { viewBox: '-0.5 -0.5 101 101', role: 'img', 'aria-label': `The cat cut into ${side} squares across and ${side} down` },
        mosaic(),
        s('path', { d: cuts(side, 100), class: side > 20 ? 'vit-cutline fine' : 'vit-cutline' }),
      ),
      h(
        'div.vit-counts',
        h('div', h('strong', number(patches)), ' patches'),
        h('div', h('strong', number(comparisons)), ' comparisons'),
        h('div.depth-closer.vit-shape', '+ 1 summary token'),
        h('div.depth-full.vit-shape', `224 ÷ ${size} = ${side} across`),
        h('div.depth-full.vit-shape', `${rows}² = ${number(entries)} scores per head`),
      ),
    );
    f.say(captions[size]);
  }
  set(
    f.body,
    UI.seg(
      [
        [32, 'Coarse'],
        [16, 'Middle'],
        [8, 'Fine'],
      ],
      16,
      paint,
      { label: 'Size of the cut' },
    ),
    panel,
  );
  paint(16);
}

/* ---------- what they found: more pictures, better score ---------- */

function results(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Compare what more pictures did to the score', tag: 'Paper’s numbers' });
  const from = 80;
  const bar = (row: (typeof transfer)[number], million: number) =>
    h(
      'div.vit-result',
      h('div.vit-label', `Learned from ${million} million pictures`),
      h('div.vit-track', h('span', { style: { width: `${(row.mean - from) * 10}%` } })),
      h('div', h('strong', `${row.mean.toFixed(2)}%`), ' of test photos named correctly'),
      h('div.vit-source', row.source, h('span.depth-closer', ` · ${row.model}`)),
    );
  f.body.append(
    h(
      'div.vit-chart',
      bar(transfer[0], 14),
      bar(transfer[1], 300),
      h('div.vit-axis', h('span', `from ${from}%`), h('span', `to ${from + 10}%`)),
      h(
        'div.depth-full.vit-shape',
        `${transfer[1].mean.toFixed(2)} − ${transfer[0].mean.toFixed(2)} = ${(transfer[1].mean - transfer[0].mean).toFixed(2)} points`,
      ),
    ),
  );
  const gain = (transfer[1].mean - transfer[0].mean).toFixed(1);
  f.say({
    idea: `Same model, same test. More pictures gave ${gain} points more. The bars start at ${from}% so the gap shows.`,
    closer: 'Same model, same test, better score. The two collections differ in their pictures as well as their number.',
    full: 'Each score is the mean of three runs, fine-tuned at 512 pixels. The two collections differ in more than size.',
  });
}

/* ---------- the maths ---------- */

function projection(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Change the selected pixel. Follow it into both outputs.', tag: 'Toy projection' });
  const values = [1, 0, 1, 0];
  let selected = 1;
  const pixels = h('div.vit-pixels', { role: 'group', 'aria-label': 'Choose one of four pixels' });
  const output = h('div.vit-output');
  const brightness = UI.slider({
    label: 'Brightness',
    min: 0,
    max: 1,
    step: 0.25,
    value: 0,
    on: (v) => {
      values[selected] = v;
      paint();
      UI.trace(output);
    },
  });
  const buttons = values.map((_, i) =>
    h('button', {
      type: 'button',
      'aria-label': `Pixel ${i + 1}`,
      onclick: () => {
        selected = i;
        brightness.set(values[i]);
        paint();
      },
    }),
  );
  set(pixels, buttons);
  const axes = ['Top minus bottom', 'Left minus right'];
  function paint(): void {
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === selected));
      button.style.setProperty('--light', `${values[i] * 100}%`);
      button.textContent = String(values[i]);
    });
    const projected = project(values);
    set(
      output,
      h('strong', `Output [${projected.map(({ sum }) => sum).join(', ')}]`),
      h(
        'div.vit-gauges.depth-before-full',
        projected.map(({ sum, terms }, j) =>
          h(
            'div',
            h('div.vit-stat', h('span', axes[j]), h('strong', String(sum))),
            h(
              'div.vit-meter',
              { role: 'img', 'aria-label': `${axes[j]}: ${sum} on a scale of minus two to two` },
              h('span.vit-meterbar', { style: { left: `${50 + Math.min(0, sum) * 25}%`, width: `${Math.abs(sum) * 25}%` } }),
              h('span.vit-zero'),
              h('span.vit-meterpick.depth-closer', { style: { left: `clamp(0px, ${50 + terms[selected] * 25}%, calc(100% - 4px))` } }),
            ),
            h('div.vit-stat.vit-shape', h('span', '−2'), h('span', '0'), h('span', '2')),
            h('div.depth-closer.vit-shape', `Pixel ${selected + 1} enters on the ${weights[j][selected] > 0 ? 'plus' : 'minus'} side.`),
          ),
        ),
      ),
      h(
        'div.depth-closer.depth-before-full',
        'Flat row ',
        values.map((v, i) => h('span.vit-value', { cls: i === selected ? 'sel' : '' }, String(v))),
      ),
      projected.map(({ terms, sum }, j) =>
        h(
          'div.depth-full.vit-terms',
          { role: 'group', 'aria-label': axes[j] },
          terms.map((term, i) =>
            h(
              'span.vit-value',
              { cls: i === selected ? 'sel' : '' },
              `${values[i]}×(${signed(weights[j][i])})`,
              h('small', `=${signed(term)}`),
            ),
          ),
          h('strong', `→ ${sum}`),
        ),
      ),
    );
    f.say({
      idea: `Pixel ${selected + 1} feeds both outputs. Each one uses its own weights.`,
      closer: 'Flattening preserves the brightness values and puts them in top-left to bottom-right order.',
      full: 'Multiply each brightness by its weight. Add the four products in each row.',
    });
  }
  set(f.body, h('div.vit-edit', pixels, brightness.el), output);
  paint();
}

function shape(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Will a smaller patch make a shorter input row?', tag: 'Calculated RGB shapes' });
  const panel = h('div.vit-rgb');
  function paint(size: 32 | 16 | 8, animate = false): void {
    const { flattened, area, channels, width, patches, rows } = rgbShape(size);
    const rowLength = (count: number): number => (count / 3072) * 80;
    const bar = (x: number, y: number, length: number, label: string, cls: string) =>
      s('rect', { x, y, width: length, height: 9, rx: 2, class: cls, 'aria-label': label });
    const drawing = s(
      'svg',
      {
        viewBox: '0 0 240 76',
        role: 'img',
        'aria-label': `One RGB patch unfolds into ${flattened} values and projects into a row of ${width} values.`,
      },
      s('rect', { x: 9, y: 12, width: 30, height: 30, class: 'vit-rgb-block', 'aria-label': 'RGB patch' }),
      s('path', { d: 'M24 12v30M9 27h30', class: 'vit-route' }),
      s('text', { x: 24, y: 70, 'text-anchor': 'middle' }, 'Patch'),
      s('path', { d: 'M43 27H48V52H86l-5-4m5 4-5 4', class: 'vit-route depth-before-full' }),
      s('path', { d: 'M43 27h10l-4-4m4 4-4 4', class: 'vit-route depth-full' }),
      bar(91, 48, rowLength(flattened), 'Input row', 'vit-rgb-block depth-before-full'),
      s('text', { x: 120, y: 70, 'text-anchor': 'middle', class: 'depth-before-full' }, 'Input row'),
      s('text', { x: 120, y: 70, 'text-anchor': 'middle', class: 'depth-full' }, 'Colour planes'),
      ['Red', 'Green', 'Blue'].flatMap((plane, index) => {
        const y = 6 + index * 16;
        return [
          s('text', { x: 87, y: y + 8, 'text-anchor': 'end', class: 'depth-closer' }, plane),
          bar(91, y, rowLength(area), `${plane} plane`, 'vit-rgb-block depth-closer'),
        ];
      }),
      s('path', { d: `M${95 + rowLength(flattened)} 52H176L192 27l-6 2m6-2 1 6`, class: 'vit-route depth-before-full' }),
      s('path', { d: `M${95 + rowLength(area)} 27H192l-4-4m4 4-4 4`, class: 'vit-route depth-full' }),
      bar(198, 22.5, rowLength(width), 'Output row', 'vit-rgb-block vit-rgb-output'),
      s('text', { x: 212, y: 70, 'text-anchor': 'middle' }, 'Output'),
    );
    set(
      panel,
      drawing,
      h('div.vit-stat', h('span', `${size} × ${size} patch`), h('strong', `${flattened} → ${width} values`)),
      h('div.depth-closer.vit-shape', `${area} values in each of ${channels} colour planes.`),
      h('div.depth-full.vit-shape', `Patch inputs: ${size} × ${size} × ${channels} = ${flattened}`),
      h('div.depth-full.vit-shape', `Projection: ${flattened} × ${width} weights`),
      h('div.depth-full.vit-shape', `Encoder: (${patches} + 1) × ${width} = ${rows} × ${width}`),
    );
    if (animate) UI.trace(drawing.querySelector('.vit-rgb-output') ?? drawing);
    f.say({
      idea: 'The patch unfolds. Its new row always has the same output width.',
      closer: 'Red, green and blue each supply one value per pixel. The three planes together give one input row.',
      full: 'The projection has one weight per input and output pair. Add the class token to get the encoder input shape.',
    });
  }
  set(
    f.body,
    UI.seg(
      [
        [32, '32 px'],
        [16, '16 px'],
        [8, '8 px'],
      ],
      16,
      (size) => paint(size, true),
      { label: 'RGB patch width' },
    ),
    panel,
  );
  paint(16);
}

export default defineVisuals({
  'vit-reader': reader,
  'vit-grid': grid,
  'vit-transfer': results,
  'vit-projection': projection,
  'vit-shape': shape,
});
