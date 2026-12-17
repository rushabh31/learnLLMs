import { UI, h, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { catPatches, catPixels, flattenCatPatch, patchShape, project, rgbShape, transfer, weights } from './maths';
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
  ['Class row', 'Put one learned row in front of all patch rows. It starts with the same learned values for every image.', '(N + 1) × D'],
  ['Stamp', 'Add a learned position vector to each row, including the class row.', '(N + 1) × D'],
  ['Mix', 'The class row can collect clues from any patch. Patch rows can also look at each other.', 'Normalize → mix → add old row'],
  ['Classify', 'Send the final class row to the classifier. This drawing does not predict a label.', 'Normalize class row → classifier'],
] as const;

const number = (n: number): string => n.toLocaleString('en-US');
const signed = (n: number): string => String(n).replace('-', '−');

function reader(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Pick a square and follow it through the reader.', tag: 'sketch' });
  let tile: number = catPatches.ear;
  let step = 0;
  let play: Loop | undefined;
  let motion: Loop | undefined;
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
    paint(true);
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
    if (!UI.motion()) {
      move(step === stages.length - 1 ? -step : 1);
      return;
    }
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
    motion?.stop();
    const pixels = flattenCatPatch(tile);
    const projection = project(pixels);
    const selected = projection.map(({ sum }) => sum);
    const position = [((tile + 1) % 3) - 1, 1];
    const stamp = selected.map((value, i) => value + position[i]);
    const plot = s('svg', { viewBox: '0 0 310 148', role: 'group', 'aria-label': `Patch ${tile + 1} at the ${stages[step][0]} stage` });
    const rect = (x: number, y: number, width: number, height: number, cls: string) =>
      s('rect', { x, y, width, height, rx: 3, class: cls });
    const label = (x: number, y: number, value: string, cls = '') => s('text', { x, y, class: cls }, value);
    const line = (d: string) => s('path', { d, class: 'vit-route' });
    const px = 9 + (tile % 4) * 22;
    const py = 15 + Math.floor(tile / 4) * 22;
    plot.append(mosaic(9, 15, 88));
    for (let i = 0; i < 16; i++) {
      const box = rect(9 + (i % 4) * 22, 15 + Math.floor(i / 4) * 22, 22, 22, i === tile ? 'vit-outline' : 'vit-cut');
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
    const patch = s('g', {});
    const magnified = step === 0;
    for (let i = 0; i < 4; i++)
      patch.append(
        s('rect', {
          x: magnified ? (i % 2) * 19 : i * 19,
          y: magnified ? Math.floor(i / 2) * 19 : 0,
          width: 19,
          height: 19,
          fill: pixelColors[pixels[i]],
          class: 'vit-sample',
        }),
      );
    const row = (x: number, y: number, values: number[], cls = 'vit-cell') =>
      s(
        'g',
        {},
        values.map((value, i) => [rect(x + i * 25, y, 22, 22, cls), label(x + i * 25 + 11, y + 16, signed(value), 'vit-cell-value')]),
      );
    const atlas = s('g', {});
    const atlasStart = 124;
    const atlasY = 104;
    const classOffset = step >= 3 ? 1 : 0;
    const atlasCell = (i: number): [number, number] => [atlasStart + (i % 9) * 19, atlasY + Math.floor(i / 9) * 18];
    const [tileX, tileY] = atlasCell(tile + classOffset);
    const [, classY] = atlasCell(0);
    if (step > 0) {
      for (let i = 0; i < 16 + classOffset; i++) {
        const [x, y] = atlasCell(i);
        const isClass = i === 0 && classOffset === 1;
        const isPicked = i === tile + classOffset;
        const cls = isClass ? 'vit-class' : isPicked ? 'vit-picked' : 'vit-cell';
        const content = rect(x, y, 16, 15, cls);
        atlas.append(content);
        if (isClass || isPicked) atlas.append(label(x + 8, y + 11, isClass ? 'C' : String(tile + 1), 'vit-atlas-label'));
        if (step >= 4) atlas.append(s('line', { x1: x + 4, x2: x + 12, y1: y - 2, y2: y - 2, class: 'vit-tab' }));
      }
    }
    let moving: SVGElement | undefined;
    let motionPath: SVGPathElement | undefined;
    const move = (node: SVGElement, d: string): void => {
      motionPath = line(d);
      moving = node;
      plot.append(motionPath, node);
    };
    if (step <= 1) {
      move(patch, `M${px} ${py} Q108 ${py} 128 34`);
      plot.append(
        label(128, 23, magnified ? 'Picked patch' : 'Read across each row'),
        label(128, 85, `Patch ${tile + 1} · row ${1 + Math.floor(tile / 4)}`, 'depth-closer'),
        label(128, 100, `Pixels ${pixels.join(' · ')}`, 'depth-full'),
      );
    } else if (step <= 4) {
      plot.append(label(125, 20, step === 4 ? 'Add location' : step === 3 ? 'Put class first' : 'Project four to two'));
      if (step === 3) {
        plot.append(row(129, 39, [0, 0], 'vit-class'), label(192, 54, 'class row'));
        move(rect(0, 0, 16, 15, 'vit-class'), `M129 61 V${classY}`);
      } else if (step === 4) {
        plot.append(row(121, 36, selected), label(174, 52, '+'), label(238, 52, '='), row(251, 36, stamp, 'vit-picked'));
        move(row(0, 0, position, 'vit-stamp'), 'M183 70 V36');
        plot.append(label(174, 89, `Position ${tile + 1}`, 'depth-closer'));
      } else {
        plot.append(row(221, 39, selected, 'vit-picked'));
        move(patch, 'M125 41 H143');
        plot.append(line('M219 51 H224'));
        plot.append(label(125, 81, `Patch ${tile + 1} → two features`, 'depth-closer'));
      }
    } else {
      plot.append(label(124, 17, step === 5 ? 'Collect clues' : 'Read the class row'));
      plot.append(rect(122, 37, 77, 26, 'vit-class'), label(126, 54, 'Class row'));
      if (step === 5) {
        const d = `M${tileX + 8} ${tileY} Q${tileX + 8} 73 157 63`;
        move(s('circle', { r: 4, class: 'vit-clue' }), d);
        plot.append(label(209, 45, `Patch ${tile + 1}`, 'depth-closer'));
      } else {
        plot.append(rect(224, 37, 80, 26, 'vit-class'), label(229, 54, 'Classifier'));
        move(s('circle', { r: 4, class: 'vit-clue' }), 'M199 50 H224');
      }
      plot.append(label(124, 85, step === 5 ? 'Any row can help' : 'Use class only', 'depth-full'));
    }
    plot.append(atlas);
    const terms = projection[0].terms.map((n) => (n < 0 ? `(${signed(n)})` : signed(n)));
    const calculation =
      step === 2
        ? `${terms.join(' + ')} = ${signed(selected[0])} in the first cell`
        : step === 4
          ? `[${selected.map(signed)}] + [${position.map(signed)}] = [${stamp.map(signed)}]`
          : stages[step][2];
    UI.setFigure(drawing, plot, h('div.vit-shape.depth-full', calculation));
    if (motionPath && moving) {
      const path = motionPath;
      const item = moving;
      const place = (t: number): void => {
        const point = path.getPointAtLength(path.getTotalLength() * t);
        item.setAttribute('transform', `translate(${point.x} ${point.y})`);
        if (step === 1) {
          patch.querySelectorAll('rect').forEach((cell, i) => {
            const flat = UI.clamp((t - 0.15) / 0.7, 0, 1);
            cell.setAttribute('x', String(((i % 2) * (1 - flat) + i * flat) * 19));
            cell.setAttribute('y', String(Math.floor(i / 2) * 19 * (1 - flat)));
          });
        }
      };
      if (animate && UI.motion() && UI.active(host)) {
        place(0);
        motion = UI.tween(host, 460, place);
      } else place(1);
    }
    count.textContent = `${step + 1}/7 · ${stages[step][0]}`;
    back.disabled = step === 0;
    next.disabled = step === stages.length - 1;
    const caption = step === 4 ? 'A separate location tab settles onto every row, including class.' : stages[step][1];
    f.say({
      idea: caption,
      closer: step === 0 ? `The highlighted patch is row ${1 + Math.floor(tile / 4)}, column ${1 + (tile % 4)}.` : caption,
      full:
        step === 0
          ? 'The teaching image yields 16 patches. P is the patch width, C counts channels, and D is the encoder width.'
          : step === 4
            ? 'This toy sum shows one position. The real model learns a position vector for every row.'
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
  const f = UI.fig(host, { do: 'If each patch is half as wide, how many rows reach the reader?', tag: 'Calculated shapes' });
  const panel = h('div.vit-grid');
  function paint(size: 32 | 16 | 8, animate = false): void {
    const { side, patches, rows, entries } = patchShape(size);
    const lines = Array.from({ length: side - 1 }, (_, i) => {
      const offset = (100 * (i + 1)) / side;
      return `M${offset} 0v100M0 ${offset}h100`;
    }).join('');
    const extent = 79;
    set(
      panel,
      s(
        'svg',
        { viewBox: '0 0 100 100', role: 'img', 'aria-label': `${side} by ${side} grid over the same cat` },
        mosaic(),
        s('rect', { x: 0, y: (Math.floor(side * 0.19) * 100) / side, width: 100, height: 100 / side, class: 'vit-strip' }),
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
          h('div.vit-pair', h('span.vit-value', String(patches)), '+', h('span.vit-value.sel', '1 class row'), `= ${rows}`),
          s(
            'svg',
            {
              class: 'vit-square',
              viewBox: '0 0 84 84',
              role: 'img',
              'aria-label': `Schematic attention square, ${rows} query rows by ${rows} key columns`,
            },
            s('rect', { x: 2, y: 2, width: extent, height: extent, class: 'vit-rgb-block' }),
            s('path', { d: `M2 ${2 + extent / 3}h${extent} M${2 + extent / 3} 2v${extent}`, class: 'vit-route depth-full' }),
          ),
        ),
        h(
          'div.depth-full.vit-shape',
          h('div', `224 ÷ ${size} = ${side} across`),
          h('div', `${side} × ${side} = ${patches} patches`),
          h('div', `${rows}² = ${number(entries)} pairs per head`),
        ),
      ),
    );
    if (animate) UI.trace(panel.querySelector('.vit-strip') ?? panel);
    f.say({
      idea: `${side} squares across and ${side} down. The yellow square tracks the same spot on the cat.`,
      closer: 'Each row can compare with every row, including the class row. The square represents the score table.',
      full: 'The marked query row and key column meet at one score. The schematic counts scores per head.',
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
        h(
          'div.vit-track',
          { style: { '--point': `${point}%` } },
          index === 1
            ? h('span.vit-gap.depth-closer', {
                style: { left: `${(transfer[0].mean - 84) * 20}%`, width: `${(transfer[1].mean - transfer[0].mean) * 20}%` },
              })
            : null,
          h('span', { cls: index === selected ? 'vit-dot sel' : 'vit-dot' }),
        ),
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
      h('div.depth-full.vit-shape', `${row.mean.toFixed(2)} − ${transfer[0].mean.toFixed(2)} = ${difference} percentage points`),
    );
    f.say({
      idea: `${row.model} pretrained on ${row.source}, then fine-tuned on ImageNet.`,
      closer: 'Both ViT-L/16 points use the same model variant. ImageNet-21k and JFT-300M are different training sources.',
      full: 'Each ± value is a run spread. Fine-tuning widths were 512 px for ViT-L/16 and 518 px for ViT-H/14.',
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
      full: 'The projection has one weight per input and output pair. Add the class row to get the encoder input shape.',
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
