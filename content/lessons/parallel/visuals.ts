/**
 * Visuals for the lesson "parallel" (Many machines). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, set } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import { MACHINES, PAPER_N, PIPELINE, batch, kept, memory, pipelineCut, shares, splitSlope, tensorCut, type Stage } from './recipe';

const NAMES: Record<string, string> = {
  E: 'E',
  P: 'P',
  Wq: 'W<sub>Q</sub>',
  Wk: 'W<sub>K</sub>',
  Wv: 'W<sub>V</sub>',
  Wo: 'W<sub>O</sub>',
  W1: 'W<sub>1</sub>',
  b1: 'b<sub>1</sub>',
  W2: 'W<sub>2</sub>',
  b2: 'b<sub>2</sub>',
  U: 'U',
  bU: 'b',
};

export default defineVisuals({
  /* One batch shared out over 1, 2, 4 or 8 machines, and the slopes added back. */
  'par-data': (host) => {
    const f = UI.fig(host, { do: 'Split the batch across machines', tag: 'real' });
    const M = model();
    const cards = h('div.par-shares');
    const head = h('div.pad-h');
    const update = h('div.par-update');
    const tokenTotal = h('b.scientist-value', { cls: 'depth-full' });

    const draw = (k: number): void => {
      const r = splitSlope(k);
      const each = batch().length / k;
      head.textContent = k === 1 ? `1 machine, ${each} sentences` : `${k} machines, ${each} sentences each`;
      const per = shares(k).map((group) => group.reduce((sum, sentence) => sum + LM.seq(sentence).length - 1, 0));
      const total = per.reduce((sum, n) => sum + n, 0);
      tokenTotal.textContent = `Total · ${total} tokens`;
      set(
        cards,
        per.map((n, i) =>
          h(
            'div.par-share',
            { 'aria-label': `Machine ${i + 1}: ${each} sentences, ${n} tokens` },
            h(
              'div.par-marks',
              Array.from({ length: each }, () => h('i')),
            ),
            h('b.par-count', { cls: 'depth-closer' }, String(n)),
          ),
        ),
      );
      update.textContent = '↓ The same nudge, apart from tiny rounding';
      UI.trace(update);
      f.say({
        idea: `${batch().length} sentences are split into ${k} groups, then joined again for one nudge.`,
        closer: `Largest difference from the unsplit calculation: ${r.diff.toExponential(2)}.`,
        full: `Token weights: [${per.join(', ')}] ÷ ${total}. Max difference: ${r.diff.toExponential(2)} across ${UI.num(M.n)} slopes.`,
      });
    };

    UI.add(f.body, [h('div.pick', h('span.note', 'Machines'), UI.chips<number>(MACHINES, 1, draw, { label: 'Machines' }))]);
    UI.add(f.side, [h('div.pad', head, cards, update, tokenTotal)]);
    draw(1);
  },

  /* The same model cut between layers, or inside its thinking layer. */
  'par-split': (host) => {
    const f = UI.fig(host, { do: 'Cut the model one way, then the other', tag: 'Real sizes' });
    const box = h('div.cut');
    const crossing = h('div.scientist-value', { cls: 'depth-full' });
    const pipe = pipelineCut();
    const tensor = tensorCut();
    const most = Math.max(...tensor.halves.flat());

    const machine = (i: 0 | 1, inside: HTMLElement, count: string, what: string): HTMLElement =>
      h(
        'div.machine' + (i ? '.two' : ''),
        h('div.pad-h', 'Machine ' + (i + 1)),
        inside,
        h('b', { cls: 'depth-closer' }, count),
        h('span.note', what),
      );
    const tables = (i: 0 | 1): HTMLElement => {
      const el = h('div.tables');
      el.innerHTML = PIPELINE[i].map((k) => `<i>${NAMES[k]}</i>`).join('');
      return el;
    };
    const switches = (i: 0 | 1): HTMLElement =>
      h(
        'div.switches',
        { role: 'img', 'aria-label': `${LM.HID / 2} switches, ${tensor.halves[i].filter((v) => v > 0).length} of them on` },
        tensor.halves[i].map((v) => {
          const c = h('i' + (v > 0 ? '' : '.off'));
          if (v > 0) c.style.setProperty('--o', (0.25 + 0.75 * (v / most)).toFixed(2));
          return c;
        }),
      );

    const draw = (how: 'layers' | 'table'): void => {
      crossing.textContent =
        how === 'layers' ? `${pipe.crossing} activations transfer per token` : `Joined bank · ${LM.HID} activations · Δ ${tensor.diff}`;
      if (how === 'layers') {
        set(
          box,
          machine(0, tables(0), UI.num(pipe.held[0]), 'numbers, up to attention'),
          h('div.wire', h('b', pipe.crossing), h('span', 'numbers cross for each token')),
          machine(1, tables(1), UI.num(pipe.held[1]), 'numbers, from the thinking layer on'),
        );
        f.say({
          idea: 'The first layer passes its result to the next layer.',
          closer: `The machines hold ${UI.num(pipe.held[0])} and ${UI.num(pipe.held[1])} numbers, respectively.`,
          full: `At each token, one activation vector of ${pipe.crossing} numbers crosses the pipeline cut.`,
        });
      } else {
        set(
          box,
          machine(0, switches(0), UI.num(tensor.held), `numbers, for switches 1 to ${LM.HID / 2}`),
          h('div.wire.fork', h('b', '↙  ↘'), h('span', 'One input'), h('b', '↘  ↙')),
          machine(1, switches(1), UI.num(tensor.held), `numbers, for switches ${LM.HID / 2 + 1} to ${LM.HID}`),
        );
        f.say({
          idea: 'One input branches to both halves of the switch bank.',
          closer: `Each machine holds ${UI.num(tensor.held)} weights and biases for ${LM.HID / 2} switches.`,
          full: `Concatenate ${LM.HID / 2} + ${LM.HID / 2} activations. Maximum difference from the unsplit bank: ${tensor.diff}.`,
        });
      }
      UI.trace(box.querySelector('.wire')!);
    };

    UI.add(f.body, [
      UI.seg<'layers' | 'table'>(
        [
          ['layers', 'Between layers'],
          ['table', 'Inside a table'],
        ],
        'layers',
        draw,
        { label: 'Cut' },
      ),
    ]);
    UI.add(f.side, [box, crossing]);
    draw('layers');
  },

  /* Training memory on one machine, by the ZeRO paper's count, as more of it is shared out. */
  'par-memory': (host) => {
    const f = UI.fig(host, { do: 'Share the training memory across machines', tag: 'Real maths' });
    const n = model().n;
    let stage: Stage = 0;
    let machines = 64;
    const strip = h('div.par-memory-strip', h('i'), h('i'), h('i'));
    const key = h('div.par-memory-key');
    const st = h('div.stat.two.mt', { cls: 'depth-closer' });
    const formula = h('b.scientist-value', { cls: 'depth-full' });
    const gb = (bytes: number): string => {
      const x = bytes / 1e9;
      return x < 10 ? x.toFixed(1) : x < 100 ? String(Number(x.toFixed(1))) : x.toFixed(0);
    };

    const draw = (): void => {
      const m = memory(stage, machines, n);
      const all = memory(0, 1, n);
      strip.querySelectorAll('i').forEach((part, i) => {
        part.style.width = `${(100 * [m.numbers, m.slopes, m.rule][i]) / all.total}%`;
      });
      set(
        key,
        ['Weights', 'Slopes', 'Optimizer'].map((label, i) => h('span', `${label}: ${stage >= 3 - i ? 'shared' : 'replicated'}`)),
      );
      set(
        st,
        h('div', h('b', UI.num(Math.round(m.total))), h('span', 'bytes on each machine, our model')),
        h('div', h('b', gb(memory(stage, machines, PAPER_N).total) + ' GB'), h('span', 'the same for a model of 7.5 billion')),
      );
      const denom = (required: number): number => (stage >= required ? machines : 1);
      formula.textContent = `Bytes/weight · 2/${denom(3)} + 2/${denom(2)} + 12/${denom(1)}`;
      f.say({
        idea: `Each machine needs ${UI.num(Math.round(m.total))} bytes in this estimate.`,
        closer: `At stage ${stage}, ${stage} of 3 partitions are shared across ${machines} machines.`,
        full: `${UI.num(n)} × (2/${denom(3)} + 2/${denom(2)} + 12/${denom(1)}) = ${UI.num(Math.round(m.total))} bytes per machine, rounded.`,
      });
    };

    const sl = UI.slider({
      label: 'Machines',
      min: 0,
      max: 6,
      value: 6,
      fmt: (v) => 2 ** v,
      on: (v) => {
        machines = 2 ** v;
        draw();
      },
    });
    UI.add(f.body, [
      h(
        'div.stack',
        h('div.pad-h', 'What is shared out'),
        UI.chips<Stage>(
          [
            [0, 'Nothing'],
            [1, 'Rule’s memory'],
            [2, '+ slopes'],
            [3, '+ numbers'],
          ],
          stage,
          (v) => {
            stage = v;
            draw();
          },
          { label: 'What is shared out' },
        ),
        sl.el,
      ),
    ]);
    UI.add(f.side, [strip, key, st, formula]);
    draw();
  },

  /* What a forward run leaves behind for the backward run, and the trade that avoids keeping it. */
  'par-keep': (host) => {
    const f = UI.fig(host, { do: 'Choose what to keep from the forward run', tag: 'Real sizes' });
    const k = kept();
    const diagram = h(
      'div.par-replay',
      h('span', 'Input'),
      h('span.mid', 'Intermediate'),
      h('span', 'Output'),
      h('small', '← Values available to compute slopes'),
    );
    const st = h('div.stat.two', { cls: 'depth-closer' });
    const replayDiff = h('b.scientist-value', { cls: 'depth-full' });

    const draw = (keep: 'all' | 'input'): void => {
      const n = keep === 'all' ? k.all : k.input;
      set(
        st,
        h('div', h('b', n), h('span', 'numbers kept for each token')),
        h('div', h('b', keep === 'all' ? 1 : 2), h('span', 'forward runs for each nudge')),
      );
      diagram.classList.toggle('replay', keep === 'input');
      replayDiff.textContent = keep === 'input' ? `Rebuilt output Δ ${k.diff}` : 'Forward activations reused';
      diagram.lastElementChild!.textContent = keep === 'input' ? '↶ Rebuild from input' : '← Use saved values';
      if (keep === 'input') UI.trace(diagram);
      f.say({
        idea:
          keep === 'input'
            ? 'A second forward pass rebuilds the missing intermediate values.'
            : 'The backward pass uses the values already on hand.',
        closer: `${n} values stored per token, ${keep === 'input' ? 2 : 1} forward passes per update.`,
        full: `With replay: ${k.all} − ${k.input} = ${k.all - k.input} fewer stored values per token. Recomputed output difference: ${k.diff}.`,
      });
    };

    UI.add(f.body, [
      UI.seg<'all' | 'input'>(
        [
          ['all', 'Every value'],
          ['input', 'Only the input'],
        ],
        'all',
        draw,
        { wrap: true, label: 'Keep' },
      ),
    ]);
    UI.add(f.side, [diagram, st, replayDiff]);
    draw('all');
  },
});
