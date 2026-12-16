/**
 * Visuals for the lesson "scale" (from our tiny model to the large ones): ladder, law.
 */
import { UI, h, s, type Loop, type Chart, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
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
  /** the power of ten at which the bar is full */
  maxLog: number;
}

interface LadderBar {
  i: HTMLElement;
  sp: HTMLElement;
  el: HTMLElement;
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
    note: 'It can read a whole book in one go. Training took over 16,000 high-end graphics chips.',
  },
};

const ROWS: LadderRow[] = [
  { label: 'Numbers inside', field: 'params', maxLog: 12 },
  { label: 'Tokens read in training', field: 'trainTokens', maxLog: 14 },
  { label: 'Tokens it reads at once', field: 'context', maxLog: 6 },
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
    const f = UI.fig(host, { do: 'Climb the ladder', tag: 'Published sizes' });
    let cur: RungId = 'ours';
    const lad = h('div.ladder');

    const bar = (): LadderBar => {
      const i = h('i');
      const sp = h('span');
      return { i, sp, el: h('div.lb', i, sp) };
    };
    const bs = ROWS.map(bar);
    UI.add(
      lad,
      ROWS.map((r, k) => h('div.lad-row', h('span.lt', r.label), bs[k].el)),
    );

    let count: Loop | null = null;
    /** the powers of ten on screen now */
    let now = ROWS.map((r) => Math.log10(LADDER[cur][r.field]));
    const draw = (): void => {
      const d = LADDER[cur];
      const from = now;
      const to = ROWS.map((r) => Math.log10(d[r.field]));
      ROWS.forEach((r, k) => {
        bs[k].i.style.width = ((to[k] / r.maxLog) * 100).toFixed(1) + '%';
      });
      // the numbers count up in powers of ten, like the bars
      count?.stop();
      count = UI.tween(host, 550, (t) => {
        now = from.map((a, k) => a + (to[k] - a) * t);
        ROWS.forEach((r, k) => {
          const v = t === 1 ? d[r.field] : Math.round(10 ** now[k]);
          bs[k].sp.textContent = v < 1e6 ? UI.num(v) : UI.big(v);
        });
      });
      f.say(
        cur === 'ours'
          ? d.note + ' The bars use a scale where each equal step to the right means ten times more.'
          : d.note +
              ' Compared with ours: <b>' +
              UI.big(d.params / OUR_PARAMS) +
              ' times</b> more numbers and <b>' +
              UI.big(d.trainTokens / OUR_TRAIN_TOKENS) +
              ' times</b> more text.',
      );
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
    const f = UI.fig(host, { do: 'Turn the two dials: model size and amount of text', tag: 'Measured curve' });
    // both dials are powers of ten
    let ln = 8;
    let ld = 9.5;
    const bx = h('div');
    const bars = UI.bars(bx, { lw: '10.6em', max: 4 });
    const big = h('b.law-n');
    let count: Loop | null = null;
    let loss: number | null = null;

    const draw = (): void => {
      const N = Math.pow(10, ln);
      const Dd = Math.pow(10, ld);
      const a = 482.01 / Math.pow(N, 0.35);
      const b = 2085.43 / Math.pow(Dd, 0.37);
      bars.set([
        { t: 'floor', p: 1.82, v: '1.82', cls: 'off' },
        { t: 'model too small', p: a, v: '+' + a.toFixed(2), cls: 'c-q' },
        { t: 'too little text', p: b, v: '+' + b.toFixed(2), cls: 'c-where' },
      ]);
      const from = loss ?? 1.82 + a + b;
      count?.stop();
      count = UI.tween(host, 300, (t) => {
        loss = from + (1.82 + a + b - from) * t;
        big.textContent = loss.toFixed(2);
      });
      const ratio = Dd / N;
      const verdict =
        a > 2 * b
          ? '<b>The model is the bottleneck.</b> More text would hardly help: it has no room to store what it reads.'
          : b > 2 * a
            ? '<b>The text is the bottleneck.</b> A bigger model would mostly memorise the little it has.'
            : '<b>Well balanced.</b> To improve from here, both dials have to grow.';
      f.say(
        verdict +
          ' About ' +
          (ratio >= 1 ? UI.big(ratio) : ratio.toFixed(2)) +
          ' tokens of text per number in the model.' +
          (N > 16e9 ? ' Past 16 billion numbers, this is extrapolated.' : ''),
      );
    };
    /** Point at the penalty a dial just changed: row 1 is the model, row 2 the text. */
    const point = (...rows: number[]): void =>
      rows.forEach((k) => {
        const row = bx.querySelectorAll('.bar-row')[k];
        if (row) UI.pulse(row);
      });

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
    const f = UI.fig(host, { do: 'Fix a budget, then split it between model and text', tag: 'Measured curve' });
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
      const low = grid.reduce((a, b) => (at(b) < at(a) ? b : a));
      ch.text(low, at(low), 'best', 'svgm', 'middle').setAttribute('dy', '-12');
      ch.dot(v, at(v));
    };
    const draw = (v: number): void => {
      const from = drawn;
      glide?.stop();
      glide = UI.tween(host, 300, (t) => plot(from + (v - from) * t));
      const N = 10 ** v;
      const D = MX.lawText(C, N);
      const best = MX.lawBest(C);
      const ratio = D / N;
      f.say(
        'A model of <b>' +
          UI.big(N) +
          '</b> parameters leaves <b>' +
          UI.big(D) +
          '</b> tokens of text, <b>' +
          (ratio >= 10 ? UI.num(ratio) : ratio.toFixed(1)) +
          '</b> for each parameter. Loss <b>' +
          at(v).toFixed(2) +
          '</b>' +
          (N / best > 10 ** 0.03
            ? '. The text is the bottleneck. Best: ' + UI.big(best) + '.'
            : best / N > 10 ** 0.03
              ? '. The model is the bottleneck. Best: ' + UI.big(best) + '.'
              : ', the lowest this budget allows.') +
          (N > 16e9 ? ' Extrapolated.' : ''),
      );
    };

    const sl = UI.slider({
      label: 'Parameters in the model',
      min: 6,
      max: 12.5,
      step: 0.01,
      value: drawn,
      fmt: (v) => UI.big(10 ** v),
      on: draw,
    });
    const budget = (c: number): void => {
      C = c;
      note.innerHTML = 'Budget: ' + (BUDGETS.find((b) => b.C === c)?.note ?? '') + ' operations';
      const best = MX.lawBest(C);
      // open on the best split, on the slider's grid, so the figure shows the numbers the text quotes
      const v = Math.round(Math.log10(best) * 100) / 100;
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
