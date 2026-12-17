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
  const mathStep = host.closest('.view')?.querySelector('[data-fig="lora-worked"]')?.closest<HTMLElement>('[data-step]')?.dataset.step;
  const mathLink = mathStep ? ` <a href="#${mathStep}">Work an example</a>.` : '';
  const drawing = h('div');
  const calculation = h('div.lora-shapes.depth-full');
  let second = 1;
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
    const { input, ax, update, product, merged, split, folded } = project(second, trained);
    const branch = mode === 'adapter';
    const output = mode === 'base' ? input : mode === 'merged' ? folded : split;
    const complete = stage === last();
    const stageName = branch ? flowNames[stage] : stage ? 'Read output' : 'Send input';
    counter.textContent = `${stage + 1}/${last() + 1} · ${stageName}`;
    previous.disabled = stage === 0;
    next.disabled = complete;
    const svg = s('svg', {
      class: 'lora-flow lora-workflow',
      viewBox: '0 0 300 137',
      role: 'img',
      'aria-label': `Cat input ${vector(input)}. ${stageName}. ${complete ? 'Output ' + vector(output) : ''}`,
    });
    const label = (x: number, y: number, copy: string, cls = '') => s('text', { x, y, class: cls }, copy);
    const cells = (x: number, y: number, data: number[], cls = '') =>
      s(
        'g',
        { class: cls },
        data.map((n, i) => {
          const center = x + (i - (data.length - 1) / 2) * 24;
          return [
            s('rect', { x: center - 11, y: y - 12, width: 22, height: 24, rx: 5, class: 'lora-data-cell' }),
            label(center, y + 4, cls.includes('lora-change') && n > 0 ? '+' + n : signed(n)),
          ];
        }),
      );
    const path = (d: string, cls = '') => s('path', { d, class: `lora-rail ${cls}` });
    svg.append(
      label(29, 17, 'Input'),
      label(142, 17, mode === 'merged' ? 'Copy W + BA' : 'Frozen W'),
      label(270, 17, 'Output'),
      path('M53 43 H248'),
      cells(29, 43, input),
      cells(142, 43, input, mode === 'merged' ? 'depth-closer lora-old' : 'lora-old'),
      complete ? cells(271, 43, output, 'lora-final') : cells(271, 43, input, 'depth-closer lora-old'),
    );
    if (complete) svg.append(label(271, 71, vector(output)));
    const correctionPath = 'M214 95 Q228 91 228 43';
    if (branch) {
      UI.add(svg, [
        path('M29 55 C29 89 53 95 80 95'),
        path('M106 95 H165', stage < 2 ? 'lora-wait' : ''),
        path(correctionPath, stage < 3 ? 'lora-wait' : ''),
        label(93, 77, 'Shrink'),
        label(190, 77, 'Expand'),
        stage >= 1 ? cells(93, 95, [ax], stage === 1 ? 'lora-final' : '') : null,
        stage >= 2 ? cells(191, 95, update, stage === 2 ? 'lora-final lora-change' : 'lora-change') : null,
        stage >= 2 ? label(191, 120, update.map((n) => (n > 0 ? '+' + n : signed(n))).join('   ·   '), 'depth-closer') : null,
        stage >= 2
          ? update.map((n, i) => {
              const x = 174 + i * 23;
              return s('line', { x1: x, y1: 128, x2: x + n * 4, y2: 128, class: 'depth-closer lora-signed' });
            })
          : [],
        s('circle', { cx: 228, cy: 43, r: 12, class: 'lora-node' }),
        label(228, 47, '+', 'lora-plus'),
      ]);
    } else if (mode === 'merged') {
      svg.append(path('M140 99 V57', 'lora-dashed'), cells(140, 100, product[0]), label(140, 127, 'Fold into the copy'));
    }
    const routes = branch
      ? ([
          ['M53 43 H117', input],
          ['M29 55 C29 89 53 95 81 95', input],
          ['M105 95 H166', [ax]],
          [correctionPath + ' H271', update],
        ] as const)
      : ([
          [mode === 'merged' ? 'M140 100 V43' : 'M53 43 H117', input],
          ['M165 43 H271', output],
        ] as const);
    const [d, carried] = routes[stage];
    set(drawing, svg);
    if (animate && UI.active(host) && UI.motion()) {
      const travel = s('path', { d, fill: 'none' });
      const token = s(
        'g',
        { 'aria-hidden': 'true', class: 'lora-final' },
        carried.map((_, i) =>
          s('rect', { x: (i - (carried.length - 1) / 2) * 11 - 5, y: -5, width: 10, height: 10, rx: 3, class: 'lora-data-cell' }),
        ),
      );
      svg.prepend(travel, token);
      const start = travel.getPointAtLength(0);
      token.setAttribute('transform', `translate(${start.x} ${start.y})`);
      motion = UI.tween(
        host,
        450,
        (t) => {
          const point = travel.getPointAtLength(travel.getTotalLength() * t);
          token.setAttribute('transform', `translate(${point.x} ${point.y})`);
          token.style.opacity = String(UI.clamp((0.85 - t) * 8, 0, 1));
        },
        () => {
          travel.remove();
          token.remove();
        },
      );
    }
    const factors = product.map((row) => row[0]);
    set(
      calculation,
      branch ? h('span', 'A: r × k') : null,
      branch
        ? stage < 2
          ? `1 × 2 − ${operand(second)} = ${signed(ax)}`
          : factors.map((factor, i) => `${signed(input[i])} + ${operand(factor)} × ${operand(ax)} = ${signed(split[i])}`).join('   ·   ')
        : mode === 'merged'
          ? `${operand(merged[0][0])} × 2 + ${operand(merged[0][1])} × ${operand(second)} = ${signed(folded[0])}`
          : `The identity rows copy both entries: ${vector(input)}`,
    );
    const story = branch
      ? [
          'The same pair sets off on both routes.',
          'Shrink to one number by taking the difference.',
          trained ? 'Expand into two signed changes.' : 'Zero B makes both changes zero.',
          'Add each change to its matching frozen output.',
        ][stage]
      : mode === 'merged'
        ? 'The merged copy gives the same result as the separate routes.'
        : 'The frozen route copies this pair.';
    f.say({
      idea: story + mathLink,
      closer: story,
      full: story,
    });
  }

  const changeInput = UI.btn(
    'Try equal inputs',
    () => {
      pause();
      second = second === 1 ? 2 : 1;
      changeInput.textContent = second === 1 ? 'Try equal inputs' : 'Restore [2, 1]';
      draw(true);
    },
    'sm',
  );
  f.body.append(preset, route, counter, h('div.lora-buttons', previous, play, next, replay, changeInput));
  f.side.append(drawing, calculation);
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
      h('div.lora-shapes.depth-full', `(${rank} × 64 + 64 × ${rank}) × ${copies} = ${integer(adapter)} adapter entries`),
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
      full: 'Rows × columns counts each table. Equal counts occur at rank 32 because 4,096 ÷ (64 + 64) = 32.',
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
  const bars = UI.bars(f.side, { lw: '6.7rem' });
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

const signed = (n: number): string => String(n).replace('-', '−');
const operand = (n: number): string => (n < 0 ? `(${signed(n)})` : signed(n));
const rowPicker = (on: (index: number) => void) =>
  UI.seg(
    [
      [0, 'Output 1'],
      [1, 'Output 2'],
    ],
    0,
    on,
    { label: 'Output to trace' },
  );

function worked(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Change the cat input and trace one output.', tag: 'Real maths' });
  const results = h('div');
  const operations = h('div.lora-math-lines');
  let second = 1;
  let index = 0;
  const draw = (): void => {
    const { ax, merged, update, input, split, folded } = project(second);
    const [a, b] = merged[index];
    const effect = index === 0 ? 2 : -1;
    const correction = update[index];
    const gauge = h(
      'div.lora-zero',
      { role: 'img', 'aria-label': `Correction ${signed(correction)}, on a scale of minus eight to eight` },
      h('span', { style: { left: `${50 + Math.min(0, correction) * 6.25}%`, width: `${Math.abs(correction) * 6.25}%` } }),
      h('i', '0'),
    );
    set(results, h('div.lora-grid', matrix('Cat input', [input]), matrix('Split', [[split[index]]]), matrix('Merged', [[folded[index]]])));
    set(
      operations,
      h('div.depth-closer', h('b', `Base ${signed(input[index])} + correction ${operand(correction)} = ${signed(split[index])}`), gauge),
      h(
        'div.depth-full',
        h('div.lora-grid', matrix('A row', [[1, -1]]), matrix('B row', [[effect]]), matrix('Merged row', [[a, b]])),
        h('div', `A · x = 1 × 2 + (−1) × ${operand(second)} = ${signed(ax)}`),
        h('div', `B × ${operand(ax)} = ${operand(effect)} × ${operand(ax)} = ${signed(correction)}`),
        h('div', `Merged · x = ${operand(a)} × 2 + ${operand(b)} × ${operand(second)} = ${signed(folded[index])}`),
      ),
    );
    f.say({
      idea: `Both routes give <b>${signed(split[index])}</b> for output ${index + 1}.`,
      closer: correction === 0 ? 'The correction is zero. This output keeps its base value.' : 'A signed correction moves the base output.',
      full: 'Each route gives the same answer. Subtract one from the other and the difference is zero.',
    });
  };
  f.body.append(
    UI.slider({
      label: 'Second input',
      min: -2,
      max: 4,
      value: 1,
      on: (v) => {
        second = v;
        draw();
      },
    }).el,
    rowPicker((v) => {
      index = v;
      draw();
    }),
    results,
  );
  f.side.append(operations);
  draw();
}

function mergeMath(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Trace one row, then fold the correction into W.', tag: 'Real maths' });
  const picture = h('div.lora-math-lines');
  const { input, ax, product, merged, split, folded, update } = project(1);
  let index = 0;
  let isMerged = false;
  const draw = (): void => {
    const base = [Number(index === 0), Number(index === 1)];
    const [a, b] = merged[index];
    const factor = product[index][0];
    const active = h(
      'div.lora-grid',
      isMerged ? matrix('Merged row', [merged[index]]) : matrix('Base row', [base]),
      isMerged ? matrix('Merged output', [[folded[index]]]) : matrix('Separate output', [[split[index]]]),
      matrix('Cat input', [input]),
    );
    set(
      picture,
      active,
      h('div.lora-grid.depth-closer', matrix('B row', [[factor]]), matrix('A row', [[1, -1]]), matrix('Correction row', [product[index]])),
      h('div.depth-closer', `First cell = ${operand(factor)} × 1 = ${signed(factor)}`),
      h(
        'div.depth-full',
        h('div.lora-grid', matrix('B · A', product), matrix('W + B · A', merged)),
        h('div', `Separate = ${input[index]} + ${operand(update[index])} = ${signed(split[index])}`),
        h('div', `Merged = ${operand(a)} × 2 + ${operand(b)} × 1 = ${signed(folded[index])}`),
        h('div', `α/r = 1. Both B rows multiply the same A · x = ${ax}.`),
      ),
    );
    if (isMerged && UI.motion())
      active.querySelector('.lora-matrix')?.animate([{ transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 240 });
    f.say({
      idea: `Both routes give output ${index + 1} the same value: <b>${signed(split[index])}</b>.`,
      closer: 'Each correction cell pairs one row of B with one column of A.',
      full: 'Multiply after adding the tables, or add after multiplying.',
    });
  };
  f.body.append(
    rowPicker((v) => {
      index = v;
      draw();
    }),
    UI.seg(
      [
        [0, 'Separate'],
        [1, 'Merged'],
      ],
      0,
      (v) => {
        isMerged = Boolean(v);
        draw();
      },
      { label: 'Route' },
    ),
  );
  f.side.append(picture);
  draw();
}

export default defineVisuals({
  'lora-path': dualPath,
  'lora-rank': bottleneck,
  'lora-results': evidence,
  'lora-worked': worked,
  'lora-merge': mergeMath,
});
