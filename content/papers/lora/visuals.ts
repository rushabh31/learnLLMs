import { UI, h, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { adapters, baseline, project, sizes } from './numbers';
import './visuals.css';

const vector = (values: number[]): string => '[' + values.join(', ').replaceAll('-', '−') + ']';
const integer = (n: number): string => n.toLocaleString('en-US');
const flowNames = ['Split', 'Shrink', 'Expand', 'Add'];
type Mode = 'base' | 'adapter' | 'merged';

function dualPath(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Trace the two routes.', tag: 'sketch', say: 'right' });
  const drawing = h('div');
  const details = h('div.lora-grid.depth-closer');
  const shapes = h('div.lora-shapes.depth-full');
  const counter = h('output.lora-count', { 'aria-live': 'polite' });
  let mode: Mode = 'adapter';
  let trained = false;
  let stage = 0;
  let playing: Loop | undefined;
  let motion: Loop | undefined;

  const pause = (): void => {
    playing?.stop();
    play.textContent = 'Play';
  };

  const play = UI.btn('Play', () => {
    if (playing?.on) {
      pause();
      return;
    }
    if (stage === last()) {
      stage = 0;
      draw();
    }
    if (!UI.motion()) {
      move(1);
      return;
    }
    play.textContent = 'Pause';
    let since = performance.now();
    playing = UI.loop(host, () => {
      if (performance.now() - since < 1200) return;
      since = performance.now();
      move(1);
      return stage !== last();
    });
    playing.stopped = pause;
  });
  const last = (): number => (mode === 'adapter' ? 3 : 1);
  const previous = UI.btn(
    'Previous',
    () => {
      pause();
      move(-1);
    },
    'sm',
  );
  const next = UI.btn(
    'Next',
    () => {
      pause();
      move(1);
    },
    'sm',
  );
  const move = (delta: number): void => {
    stage = Math.min(last(), Math.max(0, stage + delta));
    if (stage === last()) pause();
    draw(true);
  };
  const preset = UI.seg(
    [
      [0, 'Zero B'],
      [1, 'Learned preset'],
    ],
    0,
    (val) => {
      pause();
      trained = Boolean(val);
      draw(true);
    },
    { label: 'Adapter weights', wrap: true },
  );
  const route = UI.seg<Mode>(
    [
      ['base', 'Base only'],
      ['adapter', 'Adapter on'],
      ['merged', 'Merged'],
    ],
    mode,
    (value) => {
      pause();
      stage = stage === last() ? (value === 'adapter' ? 3 : 1) : 0;
      mode = value;
      draw(true);
    },
    { label: 'Output route', wrap: true },
  );
  const replay = UI.btn(
    'Restart',
    () => {
      pause();
      stage = 0;
      draw();
    },
    'sm',
  );

  function draw(animate = false): void {
    motion?.stop();
    const { input, ax, update, product, merged, split } = project(1, trained);
    const branch = mode === 'adapter';
    const output = mode === 'base' ? input : split;
    const complete = stage === last();
    const stageName = branch ? flowNames[stage] : stage ? 'Read output' : 'Send input';
    counter.textContent = `${stage + 1}/${last() + 1} · ${stageName}`;
    previous.disabled = stage === 0;
    next.disabled = complete;
    const svg = s('svg', {
      class: 'lora-flow',
      viewBox: '0 20 330 142',
      role: 'img',
      'aria-label': `Cat input ${vector(input)}. ${stageName}. ${complete ? 'Output ' + vector(output) : ''}`,
    });
    const rail = (d: string, cls: string) => s('path', { d, class: cls, fill: 'none' });
    const downstream = branch && !complete ? ' lora-wait' : '';
    svg.append(rail('M 52 59 H 279', 'lora-base' + downstream));
    if (branch) {
      svg.append(rail('M 52 59 L 81 125 H 221 L 253 59', 'lora-side'));
    }
    const box = (x: number, y: number, w: number, name: string, active = false): void => {
      svg.append(
        s('rect', { x, y: y - 16, width: w, height: 32, rx: 6, class: active ? 'lora-current' : 'lora-node' }),
        s('text', { x: x + w / 2, y: y + 4, 'text-anchor': 'middle' }, name),
      );
    };
    box(4, 59, 51, 'Cat x', stage === 0);
    box(86, 59, 113, mode === 'merged' ? 'Merged copy' : 'Frozen W', !branch && stage > 0);
    if (branch) {
      box(94, 125, 42, 'A', stage === 1);
      box(174, 125, 42, 'B', stage === 2);
      box(238, 59, 30, '+', complete);
      svg.append(
        s('text', { class: 'depth-closer', x: 154, y: 154, 'text-anchor': 'middle' }, stage >= 1 ? 'Ax = ' + ax : 'Two values → one → two'),
      );
      if (stage >= 2) svg.append(s('text', { class: 'depth-full', x: 225, y: 106 }, vector(update)));
    }
    box(271, 59, 55, complete ? vector(output) : 'Output', complete);
    svg.append(s('text', { class: 'depth-closer', x: 29, y: 32, 'text-anchor': 'middle' }, vector(input)));
    const paths = branch
      ? ['M 31 59 L 60 59', 'M 55 59 L 81 125 H 94', 'M 136 125 H 174', 'M 216 125 H 221 L 253 59 H 271']
      : ['M 55 59 H 86', 'M 199 59 H 271'];
    const travel = s('path', { d: paths[stage], fill: 'none' }) as SVGPathElement;
    const marker = s('circle', { r: 5, class: 'lora-marker' });
    if (animate && stage === 0 && mode === 'merged' && trained) travel.setAttribute('d', 'M 221 125 L 143 77');
    svg.append(travel, marker);
    set(drawing, svg);
    const place = (t: number): void => {
      const point = travel.getPointAtLength(travel.getTotalLength() * t);
      marker.setAttribute('cx', String(point.x));
      marker.setAttribute('cy', String(point.y));
    };
    if (animate && UI.active(host)) motion = UI.tween(host, 480, place);
    else place(1);
    set(
      details,
      matrix('Original W', [
        [1, 0],
        [0, 1],
      ]),
      ...(branch ? [matrix('A', [[1, -1]]), matrix('B', trained ? [[2], [-1]] : [[0], [0]])] : []),
      ...(mode === 'merged' ? [matrix('Add BA', product), matrix('Copy W + BA', merged)] : []),
    );
    set(shapes, h('span', 'W: d × k'), h('span', 'A: r × k'), h('span', 'B: d × r'), h('span', 'α/r = 1'));
    const story = branch
      ? [
          'Both routes read the cat vector.',
          'A shrinks the cat vector to one number.',
          trained ? 'B expands that number into a two-part correction.' : 'With B at zero, this route contributes nothing.',
          'Add the correction to the frozen route’s output.',
        ][stage]
      : mode === 'merged'
        ? 'Folding BA into a copy of W gives the same output.'
        : 'Only frozen W acts on x.';
    f.say({
      idea: story,
      closer: story + ` Wx gives ${vector(input)}.`,
      full: story + ` With α/r = 1, output is ${vector(output)}.`,
    });
  }

  f.body.append(preset, route, counter, drawing, h('div.lora-buttons', previous, play, next, replay));
  f.side.append(details, shapes);
  draw();
}

function matrix(name: string, rows: number[][]): HTMLElement {
  return h(
    'div.lora-matrix',
    h('b', name),
    h(
      'div',
      { style: { '--cols': rows[0].length } },
      rows.flat().map((v) => h('span', { class: v < 0 ? 'lora-negative' : null }, String(v).replace('-', '−'))),
    ),
  );
}

function bottleneck(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Change rank to compare counts.', tag: 'Real maths' });
  const picture = h('div');
  const stops = [1, 4, 8, 32, 64];
  let rank = 4;
  let copies = 1;
  const draw = (): void => {
    const { base, adapter } = sizes(rank, copies);
    const svg = s('svg', {
      class: 'lora-flow',
      viewBox: '0 0 330 135',
      role: 'img',
      'aria-label': `Rank ${rank}. ${adapter} LoRA weights or ${base} full fine-tuning weights.`,
    });
    const width = rank * 1.12;
    const y = 90 - width;
    svg.append(
      s('rect', { class: 'lora-node', x: 12, y: 18, width: 72, height: 72 }),
      s('rect', { class: 'lora-factor', x: 110, y, width: 72, height: width }),
      s('rect', { class: 'lora-factor', x: 220, y: 18, width, height: 72 }),
      s('text', { x: 21, y: 107 }, 'W · 64 × 64'),
      s('text', { x: 125, y: 107 }, 'A'),
      s('text', { x: 220, y: 107 }, 'B'),
      s('text', { class: 'depth-closer', x: 110, y: 124 }, `${rank} × 64`),
      s('text', { class: 'depth-closer', x: 220, y: 124 }, `64 × ${rank}`),
      s('path', { class: 'depth-full lora-guide', d: `M 185 ${y} h 7 V 90 h -7 M 220 13 v -5 h ${width} v 5`, fill: 'none' }),
    );
    set(
      picture,
      svg,
      h('div.lora-grid', h('span', `Full tuning · ${integer(base)}`), h('span', `LoRA · ${integer(adapter)}`)),
      h(
        'div.lora-track.depth-closer',
        h('span', { style: { width: (100 * adapter) / (base * 2) + '%' } }),
        h('i', { title: 'Equal counts at rank 32' }),
      ),
      h('div.lora-shapes.depth-full', `${copies} × (64 + 64) × ${rank} = ${integer(adapter)} · break-even at r = 32`),
    );
    const summary =
      adapter === base
        ? 'The two choices train the same number of weights.'
        : adapter < base
          ? 'The two thin factors have fewer weights to train.'
          : 'These wide factors cost more weights to train than full fine-tuning.';
    f.say({
      idea: summary,
      closer: summary + ' Each projection has its own A and B.',
      full: 'With d = k = 64, r(k + d) = dk at rank 32. W remains in use at every rank.',
    });
  };
  const slider = UI.slider({
    label: 'Rank',
    min: 0,
    max: stops.length - 1,
    value: 1,
    fmt: (v) => stops[v],
    on: (v) => {
      rank = stops[v];
      draw();
    },
  });
  const select = UI.seg(
    [
      [1, 'One projection'],
      [2, 'Two projections'],
    ],
    1,
    (v) => {
      copies = v;
      draw();
    },
    { label: 'Adapted projections', wrap: true },
  );
  f.body.append(slider.el, select, picture);
  draw();
}

function evidence(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Switch tasks and see which setting gained accuracy.', tag: 'Published results' });
  let task = 0;
  let setup = 0;
  const numbers = h('div.lora-grid');
  const bars = UI.bars(f.side, { lw: '5.8rem' });
  const equations = h('div.lora-shapes.depth-full');
  const draw = (): void => {
    const row = adapters[setup];
    const score = row.scores[task];
    const ref = baseline.scores[task];
    const delta = score - ref;
    const share = (100 * row.millions) / baseline.millions;
    set(numbers, h('span', `LoRA · ${row.millions}M trainable`), h('span', `Full tuning · ${integer(baseline.millions)}M trainable`));
    bars.set([
      { t: 'LoRA', p: score / 100, v: score.toFixed(1) + '%', cls: 'hot' },
      { t: 'Full tuning', p: ref / 100, v: ref.toFixed(1) + '%' },
    ]);
    bars.el.lastElementChild?.classList.add('depth-closer');
    set(
      equations,
      h('span', `${score.toFixed(1)} − ${ref.toFixed(1)} = ${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} points`),
      h('span', `${row.millions} ÷ ${baseline.millions} × 100 ≈ ${share.toPrecision(3)}% of trainable weights`),
    );
    const summary = `${score.toFixed(1)}% vs ${ref.toFixed(1)}% validation accuracy. This setup scored ${delta > 0 ? 'higher' : 'lower'} than full tuning.`;
    f.say({
      idea: summary,
      closer: summary + ' Both bars use a 0–100% scale.',
      full: summary + ' The study reports typical seed fluctuation of ' + (task === 0 ? '±0.5 points.' : '±0.1 points.'),
    });
  };
  f.body.append(
    UI.seg(
      [
        [0, 'WikiSQL'],
        [1, 'MNLI-matched'],
      ],
      0,
      (v) => {
        task = v;
        draw();
      },
      { label: 'Validation task', wrap: true },
    ),
    UI.seg(
      [
        [0, '4.7M'],
        [1, '37.7M'],
      ],
      0,
      (v) => {
        setup = v;
        draw();
      },
      { label: 'LoRA trainable weights' },
    ),
    numbers,
  );
  f.side.append(equations);
  draw();
}

function worked(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Change the second input and compare both routes.', tag: 'Real maths' });
  const results = h('div');
  const operations = h('div');
  const draw = (second: number): void => {
    const { ax, product, merged, update, input, split, folded } = project(second);
    const difference = split.map((v, i) => v - folded[i]);
    set(results, h('div.lora-grid', matrix('Split output', [split]), matrix('Merged output', [folded])));
    set(
      operations,
      h('div.lora-grid.depth-closer', matrix('BA', product), matrix('Merged W + BA', merged), matrix('Correction × x', [update])),
      h(
        'div.lora-grid.depth-full',
        matrix('Split − merged', [difference]),
        h(
          'div.lora-shapes',
          h('span', `Row 1 · 2 + 2 × (${ax}) = 3 × 2 − 2 × (${second})`),
          h('span', `Row 2 · ${second} − (${ax}) = −2 + 2 × (${second})`),
        ),
      ),
    );
    f.say({
      idea: `For x = ${vector(input)}, both routes give ${vector(split)}.`,
      closer: `A reads 2 − ${second} = ${ax}. B sends ${vector(update)} to the sum.`,
      full: `Wx + B(Ax) = (W + BA)x. The component differences are ${vector(difference)}.`,
    });
  };
  f.body.append(UI.slider({ label: 'Second input', min: -2, max: 4, value: 1, on: draw }).el, results);
  f.side.append(operations);
  draw(1);
}

export default defineVisuals({
  'lora-path': dualPath,
  'lora-rank': bottleneck,
  'lora-results': evidence,
  'lora-worked': worked,
});
