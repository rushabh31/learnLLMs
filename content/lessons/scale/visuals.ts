/**
 * Visuals for the lesson "scale" (from our tiny model to the large ones): ladder, law.
 */
import { UI, h, s, type Loop, type Chart, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import * as MX from '@/visuals/maths';

type RungId = 'ours' | 'gpt2' | 'gpt3' | 'llama';

/** One model on the ladder, with its published sizes. */
interface Rung {
  name: string;
  /** numbers inside the model (parameters) */
  params: number;
  /** tokens read during training */
  trainTokens: number;
  /** tokens it reads at once (context window) */
  context: number;
  note: string;
}

type Measure = 'params' | 'trainTokens' | 'context';

/** One bar of the ladder. */
interface LadderRow {
  label: string;
  field: Measure;
}

/** Sizes of our own model, the yardstick for the comparisons. */
const OUR_PARAMS = 3643;
const OUR_TRAIN_TOKENS = 2287;

const LADDER: Record<RungId, Rung> = {
  ours: {
    name: 'Ours',
    params: OUR_PARAMS,
    trainTokens: OUR_TRAIN_TOKENS,
    context: 8,
    note: 'Trained on your device in under a minute.',
  },
  gpt2: {
    name: 'GPT-2 small, 2019',
    params: 124e6,
    trainTokens: 1e10,
    context: 1024,
    note:
      'It wrote fluent paragraphs, which amazed people back then. ' +
      'Its training text was about 40 GB of web pages, roughly ten billion tokens.',
  },
  gpt3: {
    name: 'GPT-3, 2020',
    params: 175e9,
    trainTokens: 300e9,
    context: 2048,
    note: 'Big enough to answer questions, translate and write simple programs without being trained for any of them.',
  },
  llama: {
    name: 'Llama 3.1 405B, 2024',
    params: 405e9,
    trainTokens: 15e12,
    context: 128000,
    note: 'It can read a whole book in one go. Training took up to 16,000 H100 GPUs.',
  },
};

const ROWS: LadderRow[] = [
  { label: 'Numbers inside', field: 'params' },
  { label: 'Tokens read in training', field: 'trainTokens' },
  { label: 'Tokens it reads at once', field: 'context' },
];

/** Axis captions on lines of their own: the kit's `xl` runs into the last tick, and its `yl` into a curve that reaches the top. */
const captions = (ch: Chart, x: string, y: string): void => {
  // 10px wider, for the half of the last tick label that the kit lets hang over the edge
  ch.el.setAttribute('viewBox', `0 -14 ${ch.W + 10} ${ch.H + 28}`);
  ch.el.append(s('text', { x: ch.W - 10, y: ch.H + 10, 'text-anchor': 'end' }, x), s('text', { x: 4, y: -3 }, y));
};

export default defineVisuals({
  /* Our model next to three published ones, on a scale where each step is ten times more. */
  ladder: (host) => {
    const f = UI.fig(host, { do: 'Compare sizes. Each tick means ×10.', tag: 'Published sizes' });
    let cur: RungId = 'gpt2';
    const pos = (v: number): string => (100 * Math.log10(v)) / 14 + '%';
    const ruler = [
      [1, '1'],
      [1e3, '1K'],
      [1e6, '1M'],
      [1e9, '1B'],
      [1e12, '1T'],
      [1e14, '100T'],
    ] as const;
    const lad = h(
      'div.ladder',
      h(
        'div.scale-ruler',
        ruler.map(([value, label], i) =>
          h('span', { cls: i && i < ruler.length - 1 ? 'depth-closer' : '', style: { left: pos(value) } }, label),
        ),
      ),
    );
    const rows = ROWS.map(({ label, field }) => {
      const number = h('b');
      const ratio = h('small.depth-full.scale-ratio');
      const endpoint = h('i.scale-now');
      const before = h('i.scale-before', { style: { '--pos': pos(LADDER.ours[field]) } });
      const track = h('div.scale-track', { 'aria-hidden': 'true' }, endpoint, before);
      lad.append(h('div.scale-row', h('span', label), h('span.scale-count', number, ratio), track));
      return { number, endpoint, field, ratio };
    });
    const draw = (): void => {
      const model = LADDER[cur];
      rows.forEach(({ number, endpoint, field, ratio }) => {
        number.textContent =
          (cur === 'gpt2' && field === 'trainTokens' ? '≈' : '') + (model[field] < 1e6 ? UI.num(model[field]) : UI.big(model[field]));
        endpoint.style.width = pos(model[field]);
        ratio.textContent =
          ' · ' +
          UI.big(model[field] / LADDER.ours[field])
            .replace(' thousand', 'K')
            .replace(' million', 'M')
            .replace(' billion', 'B')
            .replace(' trillion', 'T') +
          '× ours';
      });
      const factor = model.params / OUR_PARAMS;
      const decades = Math.log10(factor);
      const largest = ROWS.reduce((a, b) => (model[b.field] / LADDER.ours[b.field] > model[a.field] / LADDER.ours[a.field] ? b : a));
      f.say({
        idea:
          cur === 'ours'
            ? 'The dashed marks pin our model. Choose a published model to compare.'
            : largest.label + ' grew the most relative to ours.',
        closer: model.name + ' is ' + decades.toFixed(1) + ' tenfold steps away in parameter count.',
        full: UI.num(model.params) + ' ÷ ' + UI.num(OUR_PARAMS) + ' parameters ≈ ' + UI.big(factor) + '×. Dashed marks show ours.',
      });
    };

    const pick = UI.seg<RungId>(
      [
        ['ours', 'Ours'],
        ['gpt2', 'GPT-2 small'],
        ['gpt3', 'GPT-3'],
        ['llama', 'Llama 3.1'],
      ],
      cur,
      (v) => {
        cur = v;
        draw();
      },
      { wrap: true, label: 'Model' },
    );

    f.body.appendChild(pick);
    f.side.appendChild(lad);
    draw();
  },

  /* A measured scaling law: loss = floor + a term for model size + a term for the amount of text. */
  law: (host) => {
    const f = UI.fig(host, { do: 'Turn the two dials: model size and amount of text', tag: 'Fitted estimate' });
    // both dials are powers of ten
    let ln = 8;
    let ld = 9.5;
    const bx = h('div');
    const parts = ['Floor', 'Model', 'Text'].map((label) => ({
      label,
      piece: h('i'),
      amount: h('b.depth-closer'),
    }));
    const legend = h(
      'div.scale-key',
      parts.map(({ label, amount }) => h('span', label, amount)),
    );
    bx.append(
      h(
        'div.scale-loss',
        { 'aria-hidden': 'true' },
        parts.map(({ piece }) => piece),
      ),
      legend,
    );
    const cost = h('span.depth-full.scale-cost');
    legend.append(cost);
    const big = h('b.law-n');
    let count: Loop | null = null;
    let loss: number | null = null;

    const draw = (): void => {
      const N = Math.pow(10, ln);
      const Dd = Math.pow(10, ld);
      const a = 482.01 / Math.pow(N, 0.35);
      const b = 2085.43 / Math.pow(Dd, 0.37);
      [1.82, a, b].forEach((p, i) => {
        parts[i].piece.style.width = (p / 7) * 100 + '%';
        parts[i].amount.textContent = p.toFixed(2);
      });
      const from = loss ?? 1.82 + a + b;
      count?.stop();
      count = UI.tween(host, 300, (t) => {
        loss = from + (1.82 + a + b - from) * t;
        big.textContent = loss.toFixed(2);
      });
      const ratio = Dd / N;
      cost.textContent = 'Cost ≈ ' + (6 * N * Dd).toExponential(1).replace('e+', ' × 10^') + ' ops';
      const estimate = N > 16e9 ? ' Extrapolated.' : '';
      f.say({
        idea:
          (Math.abs(a - b) < 0.005
            ? 'The two size penalties are close.'
            : a > b
              ? 'Model size adds the larger penalty.'
              : 'Text size adds the larger penalty.') + estimate,
        closer: (ratio < 1 ? ratio.toFixed(2) : UI.big(ratio)) + ' tokens per parameter.' + estimate,
        full: 'Loss ≈ 1.82 + ' + a.toFixed(2) + ' + ' + b.toFixed(2) + ' ≈ ' + (1.82 + a + b).toFixed(2) + '.' + estimate,
      });
    };
    const point = (...rows: number[]): void => rows.forEach((k) => UI.trace(parts[k].piece));

    const sn = UI.slider({
      label: 'Numbers in the model',
      min: 6,
      max: 12,
      step: 0.25,
      value: ln,
      fmt: (v) => UI.big(Math.pow(10, v)),
      on: (v) => {
        ln = v;
        draw();
      },
    });
    const sd = UI.slider({
      label: 'Tokens of training text',
      min: 8,
      max: 14,
      step: 0.25,
      value: ld,
      fmt: (v) => UI.big(Math.pow(10, v)),
      on: (v) => {
        ld = v;
        draw();
      },
    });

    sn.el.addEventListener('change', () => point(1));
    sd.el.addEventListener('change', () => point(2));

    const preset = (a: number, b: number): void => {
      point(...[ln !== a ? [1] : [], ld !== b ? [2] : []].flat());
      ln = a;
      ld = b;
      sn.set(a);
      sd.set(b);
      draw();
    };
    const presetChip = (label: string, a: number, b: number): HTMLButtonElement =>
      h('button.chip', { type: 'button', onclick: () => preset(a, b) }, label);

    UI.add(f.body, [h('div.stack', sn.el, sd.el)]);
    UI.add(f.side, [
      h(
        'div.row.presets',
        { role: 'group', 'aria-label': 'Try a real model' },
        presetChip('GPT-2 small', 8, 10),
        presetChip('GPT-3', 11.25, 11.5),
        presetChip('Llama 3.1', 11.5, 13.25),
      ),
      h('div.pad.mt', h('div.pad-h.law-h', h('span', 'Predicted loss (lower is better)'), big), bx),
    ]);
    draw();
  },

  /* One compute budget, split between model size and text: the loss along that line of the fitted curve. */
  'law-split': (host) => {
    const f = UI.fig(host, { do: 'Fix a budget, then split it between model and text', tag: 'Fitted estimate' });
    const BUDGETS = [
      { C: 1e18, label: 'Small budget', note: '10<sup>18</sup>' },
      { C: 1e21, label: 'Medium', note: '10<sup>21</sup>' },
      { C: 6 * 175e9 * 300e9, label: 'Large', note: '3 × 10<sup>23</sup>' },
    ];
    const grid = Array.from({ length: 66 }, (_, i) => (60 + i) / 10);
    const ch = UI.chart({
      w: 340,
      h: 128,
      x: [6, 12.5],
      y: [1.8, 6],
      xt: [6, 9, 12],
      xf: (t) => UI.big(10 ** t),
      yt: [2, 3, 4, 5, 6],
      label: 'Loss along one compute budget, by model size',
    });
    captions(ch, 'parameters', 'loss');
    const note = h('p.note');
    let C = BUDGETS[1].C;
    let drawn = 9;
    let glide: Loop | null = null;

    const at = (v: number): number => MX.lawLoss(10 ** v, MX.lawText(C, 10 ** v));
    const plot = (v: number): void => {
      drawn = v;
      ch.clear();
      ch.line(grid.map((x): Pt => [x, at(x)]));
      const low = Math.log10(MX.lawBest(C));
      ch.text(low, at(low), 'min ' + at(low).toFixed(2), 'svgm depth-full', 'middle').setAttribute('dy', '-12');
      ch.line(
        [
          [v, 1.8],
          [v, at(v)],
          [low, at(v)],
        ],
        'scale-guide depth-closer',
      );
      ch.dot(low, at(low)).classList.add('scale-best');
      ch.dot(v, at(v));
    };
    const draw = (v: number): void => {
      const from = drawn;
      glide?.stop();
      glide = UI.tween(host, 300, (t) => plot(from + (v - from) * t));
      const N = 10 ** v;
      const D = MX.lawText(C, N);
      const best = MX.lawBest(C);
      const loss = at(v).toFixed(2);
      const minimum = at(Math.log10(best)).toFixed(2);
      const extra = at(v) - at(Math.log10(best));
      const estimate = N > 16e9 ? ' Extrapolated.' : '';
      f.say({
        idea:
          (loss === minimum ? 'This split ties the best loss at two decimals.' : 'This split raises the loss above the hollow target.') +
          estimate,
        closer: UI.big(N) + ' parameters leave ' + UI.big(D) + ' tokens. Loss ' + loss + ' vs ' + minimum + ' at best.' + estimate,
        full:
          '6 × ' +
          UI.big(N) +
          ' × ' +
          UI.big(D) +
          ' ≈ ' +
          C.toExponential(1).replace('e+', ' × 10^') +
          ' ops. ' +
          (extra < 1e-8 ? 'At minimum.' : extra < 0.001 ? 'Within 0.001 of minimum.' : 'Excess loss ' + extra.toFixed(3) + '.') +
          estimate,
      });
    };

    const sl = UI.slider({
      label: 'Parameters in the model',
      min: 6,
      max: 12.5,
      step: 0.001,
      value: drawn,
      fmt: (v) => UI.big(10 ** v),
      on: draw,
    });
    const budget = (c: number): void => {
      C = c;
      note.innerHTML = 'Budget: ' + (BUDGETS.find((b) => b.C === c)?.note ?? '') + ' operations';
      const best = MX.lawBest(C);
      // open on the best split, on the slider's grid, so the figure shows the numbers the text quotes
      const v = Math.round(Math.log10(best) * 1000) / 1000;
      sl.set(v);
      draw(v);
    };
    const pick = UI.seg<number>(
      BUDGETS.map((b) => [b.C, b.label] as const),
      C,
      budget,
      { label: 'Compute budget' },
    );
    UI.add(f.body, [h('div.stack', pick, note, sl.el)]);
    f.side.appendChild(h('div.pad', ch.el));
    budget(C);
  },
});
