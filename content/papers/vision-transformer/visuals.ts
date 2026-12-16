import { UI, h, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { catPatches, catPixels, flattenCatPatch, patchShape, project, transfer, weights } from './maths';
import './visuals.css';

const pixelColors = ['var(--paper)', 'var(--deep)', 'var(--ink)', 'var(--ink3)'];

function mosaic(x = 0, y = 0, size = 100) {
  const cell = 100 / catPixels.length;
  return s(
    'svg',
    { x, y, width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': 'true' },
    catPixels.flatMap((row, j) =>
      [...row].map((color, i) =>
        s('rect', {
          x: i * cell,
          y: j * cell,
          width: cell,
          height: cell,
          fill: pixelColors[+color],
        }),
      ),
    ),
  );
}

const stages = [
  ['Cut', 'Cut the picture into squares. Each square keeps the colours of its own pixels.', '4 × 4 picture grid'],
  ['Flatten', 'Read each square’s pixels in order. The highlighted square becomes one row in the ribbon.', 'N × (P²C)'],
  ['Project', 'Use the same projection for each row. The result has the width the encoder expects.', 'N × (P²C) → N × D'],
  ['Stamp', 'Add a learned class row and a position vector to each row.', '(N + 1) × D'],
  [
    'Mix',
    'The class row can collect clues from any patch. Patch rows can also look at each other.',
    'LN → attention → add · LN → MLP → add',
  ],
  ['Classify', 'Send the final class row to the classifier. This drawing does not predict a label.', 'LN(final class row) → classifier'],
] as const;

const number = (n: number): string => n.toLocaleString('en-US');

function reader(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Pick a square and follow it through the reader.', tag: 'sketch' });
  let tile: number = catPatches.ear;
  let step = 0;
  let play: Loop | undefined;
  const drawing = h('div.vit-reader');
  const count = h('span.vit-count');
  const parts = UI.seg<number>(
    [
      [catPatches.ear, 'Ear'],
      [catPatches.eye, 'Eye'],
      [catPatches.ground, 'Ground'],
    ],
    1,
    choose,
    { label: 'Track a patch' },
  );
  const back = UI.btn('Back', () => move(-1), 'sm');
  const next = UI.btn('Next', () => move(1), 'sm');
  const run = UI.btn('Play', toggle, 'sm');
  function choose(selected: number): void {
    stop();
    tile = selected;
    parts.setValue(Object.values<number>(catPatches).includes(tile) ? tile : null);
    paint();
  }
  function stop(): void {
    play?.stop();
    play = undefined;
    run.textContent = 'Play';
  }
  function move(delta: number): void {
    stop();
    step = Math.max(0, Math.min(stages.length - 1, step + delta));
    paint(true);
  }
  function toggle(): void {
    if (play) {
      stop();
      return;
    }
    if (step === stages.length - 1) {
      step = 0;
      paint();
    }
    run.textContent = 'Pause';
    let time = performance.now();
    play = UI.loop(host, () => {
      if (performance.now() - time < 1450) return;
      time = performance.now();
      step++;
      paint(true);
      if (step === stages.length - 1) {
        stop();
        return false;
      }
    });
    play.stopped = stop;
  }
  function paint(animate = false): void {
    const plot = s('svg', { viewBox: '0 0 360 116', role: 'group', 'aria-label': `Patch ${tile + 1} at the ${stages[step][0]} stage` });
    const rect = (x: number, y: number, width: number, height: number, cls: string) =>
      s('rect', { x, y, width, height, rx: 2, class: cls });
    const label = (x: number, y: number, value: string, cls = '') => s('text', { x, y, class: cls }, value);
    plot.append(mosaic(12, 5));
    for (let i = 0; i < 16; i++) {
      const box = rect(12 + (i % 4) * 25, 5 + Math.floor(i / 4) * 25, 25, 25, i === tile ? 'vit-outline' : 'vit-cut');
      box.setAttribute('role', 'button');
      box.setAttribute('tabindex', '0');
      box.setAttribute('aria-label', `Patch ${i + 1}`);
      box.setAttribute('aria-pressed', String(i === tile));
      box.setAttribute('data-focus-key', String(i));
      box.addEventListener('click', () => choose(i));
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          choose(i);
        }
      });
      plot.append(box);
    }
    const x = 136 + (tile % 8) * 25;
    const y = 22 + Math.floor(tile / 8) * 32;
    const originX = 24.5 + (tile % 4) * 25;
    const originY = 17.5 + Math.floor(tile / 4) * 25;
    plot.append(
      label(136, 14, ['Row-major order', 'Pixels in rows', 'Shared projection', 'Learned positions', 'Encoder', 'Class readout'][step]),
    );
    let picked: SVGElement | undefined;
    if (step > 0) {
      plot.append(s('path', { d: `M${originX} ${originY} H121V${y + 11}H${x}`, class: 'vit-route depth-closer' }));
      if (step >= 4) {
        for (const index of new Set([tile, 3, 15])) {
          const bx = 136 + (index % 8) * 25;
          const by = 22 + Math.floor(index / 8) * 32;
          const lane = bx + 24;
          plot.append(s('path', { d: `M${bx + 22} ${by + 15}H${lane}V78Q${lane} 86 169 91`, class: 'vit-route' }));
        }
      }
      for (let i = 0; i < 16; i++) {
        const bx = 136 + (i % 8) * 25;
        const by = 22 + Math.floor(i / 8) * 32;
        const cell = rect(bx, by, 22, 22, i === tile ? 'vit-picked' : 'vit-cell');
        const token = s('g', {}, cell);
        if (step === 1) {
          token.append(
            ...flattenCatPatch(i).map((colour, j) =>
              s('rect', { x: bx + 3 + j * 4, y: by + 15, width: 4, height: 5, fill: pixelColors[colour] }),
            ),
          );
          token.append(label(bx + 11, by + 12, String(i + 1), 'vit-index'));
        } else {
          token.append(label(bx + 4, by + 14, String(i + 1)));
          if (step === 2) token.append(s('path', { d: `M${bx + 2} ${by + 17}h17`, class: 'vit-route depth-full' }));
        }
        if (i === tile) picked = token;
        plot.append(token);
      }
      if (step >= 3) {
        plot.append(rect(136, 91, 66, 21, 'vit-class'), label(144, 103, 'Class row'));
        if (step === 5) plot.append(s('path', { d: 'M202 100H225l-5-4m5 4-5 4', class: 'vit-route' }), label(233, 103, 'Classifier'));
      }
    } else {
      plot.append(
        label(136, 39, `Patch ${tile + 1}`),
        label(136, 58, `Row ${1 + Math.floor(tile / 4)}, column ${1 + (tile % 4)}`, 'depth-closer'),
        label(136, 79, '4 × 4 = 16 patches', 'depth-full'),
      );
    }
    UI.setFigure(drawing, plot, h('div.vit-shape.depth-full', stages[step][2]));
    if (animate && picked && UI.motion()) {
      if (step === 1)
        picked.animate([{ transform: `translate(${originX - x - 10}px, ${originY - y - 10}px)` }, { transform: 'translate(0, 0)' }], {
          duration: 430,
          easing: 'ease-out',
        });
      else UI.trace(step >= 4 ? (plot.querySelector('.vit-class') ?? picked) : picked);
    }
    count.textContent = `${step + 1}/6 · ${stages[step][0]}`;
    back.disabled = step === 0;
    next.disabled = step === stages.length - 1;
    const caption = stages[step][1];
    f.say({
      idea: caption,
      closer:
        step === 0
          ? `The highlighted patch is row ${1 + Math.floor(tile / 4)}, column ${1 + (tile % 4)}.`
          : `Patch ${tile + 1} keeps its place in the order. ${caption}`,
      full:
        step === 0
          ? 'The teaching image yields 16 patches. P is the patch width, C counts channels, and D is the encoder width.'
          : step === 3
            ? `Patch ${tile + 1} receives the learned vector for position ${tile + 1}. The class row receives its own position vector.`
            : caption,
    });
  }
  set(
    f.body,
    parts,
    drawing,
    count,
    h(
      'div.vit-buttons',
      back,
      next,
      UI.btn('Restart', () => move(-stages.length), 'sm'),
      run,
    ),
  );
  paint();
}

function grid(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Change the patch width on the same 224 × 224 image.', tag: 'Calculated shapes' });
  const panel = h('div.vit-grid');
  function paint(size: 32 | 16 | 8): void {
    const { side, patches, rows, entries } = patchShape(size);
    const lines = Array.from({ length: side - 1 }, (_, i) => {
      const offset = (100 * (i + 1)) / side;
      return `M${offset} 0v100M0 ${offset}h100`;
    }).join('');
    const extent = (79 * rows) / 785;
    set(
      panel,
      s(
        'svg',
        { viewBox: '0 0 100 100', role: 'img', 'aria-label': `${side} by ${side} grid over the same cat` },
        mosaic(),
        s('path', { d: lines, class: 'vit-cut' }),
        s('rect', {
          x: (Math.floor(side * 0.34) * 100) / side,
          y: (Math.floor(side * 0.19) * 100) / side,
          width: 100 / side,
          height: 100 / side,
          class: 'vit-outline',
        }),
      ),
      h(
        'div',
        h('strong', `${patches} patch tokens`),
        h(
          'div.depth-closer',
          `+ 1 class row = ${rows} rows`,
          s(
            'svg',
            {
              class: 'vit-square',
              viewBox: '0 0 84 84',
              role: 'img',
              'aria-label': `An attention square of ${rows} rows per side, scaled for comparison`,
            },
            s('rect', { x: 2, y: 2, width: extent, height: extent, class: 'vit-cell' }),
            s('path', { d: `M2 2l${extent} ${extent}`, class: 'vit-route' }),
          ),
        ),
        h('div.depth-full.vit-shape', `${rows}² = ${number(entries)} pairs per head`),
      ),
    );
    f.say({
      idea: `${side} squares across and ${side} down. The yellow square tracks the same spot on the cat.`,
      closer: 'Each row can compare with every row, including the class row. The square represents the score table.',
      full: 'Halving patch width roughly quadruples the row count and gives close to 16 times as many pairs. This is a count of scores.',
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
      paint,
      { label: 'Patch width' },
    ),
    panel,
  );
  paint(16);
}

function results(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Compare pretraining sources for ViT-L/16.', tag: 'Published · Table 2' });
  const chart = h('div.vit-chart');
  function paint(selected: 0 | 1): void {
    const row = transfer[selected];
    const result = (index: 0 | 1 | 2, cls = '') => {
      const r = transfer[index];
      const point = (r.mean - 84) * 20;
      return h(
        'div.vit-result',
        { cls: cls },
        h('div.vit-stat', h('span', index === 2 ? r.model : r.source), h('strong', `${r.mean.toFixed(2)} ± ${r.sd.toFixed(2)}%`)),
        h('div.vit-track', { style: { '--point': `${point}%` } }, h('span', { cls: index === selected ? 'vit-dot sel' : 'vit-dot' })),
      );
    };
    const difference = (row.mean - transfer[0].mean).toFixed(2);
    set(
      chart,
      result(0, selected === 0 ? '' : 'depth-closer'),
      result(1, selected === 1 ? '' : 'depth-closer'),
      result(2, 'depth-full'),
      h('div.vit-axis', h('span', '84%'), h('span', 'ImageNet top-1'), h('span', '89%')),
      h('div.depth-closer', `Selected vs. ImageNet-21k: +${difference} points`),
      h('div.depth-full', 'Fine-tuning input width: 512 px for ViT-L/16, 518 px for ViT-H/14.'),
    );
    f.say({
      idea: `${row.model} pretrained on ${row.source}, then fine-tuned on ImageNet.`,
      closer: 'Both ViT-L/16 points use the same model variant. ImageNet-21k and JFT-300M are different training sources.',
      full: 'Each ± value is the standard deviation of accuracy over three fine-tuning runs, in percentage points.',
    });
  }
  set(
    f.body,
    UI.seg(
      [
        [0, 'ImageNet-21k'],
        [1, 'JFT-300M'],
      ],
      0,
      paint,
      { label: 'Pretraining source' },
    ),
    chart,
  );
  paint(0);
}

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
        'div.depth-closer',
        'Flat row ',
        values.map((v, i) => h('span.vit-value', { cls: i === selected ? 'sel' : '' }, String(v))),
      ),
      projected.map(({ terms, sum }, j) =>
        h(
          'div.depth-full.vit-terms',
          terms.map((term, i) =>
            h('span.vit-value', { cls: i === selected ? 'sel' : '' }, `${values[i]}×(${weights[j][i]})`, h('small', `=${term}`)),
          ),
          h('strong', `→ ${sum}`),
        ),
      ),
    );
    f.say({
      idea: `Pixel ${selected + 1} feeds both outputs. Each one uses its own weights.`,
      closer: 'Flattening preserves the brightness values and puts them in top-left to bottom-right order.',
      full: 'Multiply each pixel by its weight in each row, then add. A 16 × 16 RGB patch starts with 768 entries.',
    });
  }
  set(f.body, h('div.vit-edit', pixels, brightness.el), output);
  paint();
}

export default defineVisuals({
  'vit-reader': reader,
  'vit-grid': grid,
  'vit-transfer': results,
  'vit-projection': projection,
});
