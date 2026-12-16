/**
 * Visuals for the lesson "parallel" (Many machines). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, set } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import { MACHINES, PAPER_N, PIPELINE, batch, kept, memory, pipelineCut, size, splitSlope, tensorCut, type Stage } from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';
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
    const barBox = h('div.mt');
    const bars = UI.bars(barBox, { lw: '7.2em' });
    const cards = h('div.cards');
    const head = h('div.pad-h');
    const st = h('div.stat.two.mt');

    const draw = (k: number): void => {
      const r = splitSlope(k);
      const each = batch().length / k;
      head.textContent = k === 1 ? `1 machine, ${each} sentences` : `${k} machines, ${each} sentences each`;
      set(
        cards,
        r.parts.map((p) => h('div', h('span', 'loss'), h('b', p.loss.toFixed(2)), h('span', 'slope'), h('b', p.size.toFixed(2)))),
      );
      const one = size(r.one);
      bars.set(
        [
          { t: 'one machine', p: one, v: one.toFixed(3) },
          ...(k === 1 ? [] : [{ t: 'added up', p: size(r.g), v: size(r.g).toFixed(3), cls: 'hot' }]),
        ],
        { max: one },
      );
      set(
        st,
        h('div', h('b', UI.num(M.n)), h('span', 'slopes, one for each number')),
        h('div', h('b', k === 1 ? '?' : r.diff.toFixed(6)), h('span', 'largest difference from one machine')),
      );
      f.say(
        k === 1
          ? `One machine reads all ${each} sentences and finds ${b(UI.num(M.n))} slopes. Split them over 4 machines and add the slopes up. Same nudge, or only close? Decide first.`
          : k === 8
            ? `Eight machines, ${each} sentences each. Still the same nudge. What grows is the sending: ${b(UI.num(M.n))} numbers back from every machine, at every nudge.`
            : `${k} machines, ${each} sentences each. Their slopes, added in proportion, differ from the single machine’s by at most ${b(r.diff.toFixed(6))}. It is the same nudge.`,
      );
    };

    UI.add(f.body, [h('div.pick', h('span.note', 'Machines'), UI.chips<number>(MACHINES, 1, draw, { label: 'Machines' }))]);
    UI.add(f.side, [h('div.pad', head, cards, barBox), st]);
    draw(1);
  },

  /* The same model cut between layers, or inside its thinking layer. */
  'par-split': (host) => {
    const f = UI.fig(host, { do: 'Cut the model one way, then the other', tag: 'Real sizes' });
    const box = h('div.cut');
    const pipe = pipelineCut();
    const tensor = tensorCut();
    const most = Math.max(...tensor.halves.flat());

    const machine = (i: 0 | 1, inside: HTMLElement, count: string, what: string): HTMLElement =>
      h('div.machine' + (i ? '.two' : ''), h('div.pad-h', 'Machine ' + (i + 1)), inside, h('b', count), h('span.note', what));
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
      if (how === 'layers') {
        set(
          box,
          machine(0, tables(0), UI.num(pipe.held[0]), 'numbers, up to attention'),
          h('div.wire', h('b', pipe.crossing), h('span', 'numbers cross for each token')),
          machine(1, tables(1), UI.num(pipe.held[1]), 'numbers, from the thinking layer on'),
        );
        f.say(
          `Each tile is one of the model’s tables. Machine 1 looks back, machine 2 thinks and scores. After “the cat sat on the”, each token’s vector of ${b(pipe.crossing)} numbers is handed over. The second waits for the first: a ${b('pipeline')}.`,
        );
      } else {
        set(
          box,
          machine(0, switches(0), UI.num(tensor.held), `numbers, for switches 1 to ${LM.HID / 2}`),
          h('div.wire', h('b', 'same'), h('span', 'vector goes into both at once')),
          machine(1, switches(1), UI.num(tensor.held), `numbers, for switches ${LM.HID / 2 + 1} to ${LM.HID}`),
        );
        f.say(
          `Each machine works out ${LM.HID / 2} of the thinking layer’s ${LM.HID} switches for “the cat sat on the”, at the same moment. Joined, they differ from one machine’s ${LM.HID} by ${b(tensor.diff)}.`,
        );
      }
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
    f.side.appendChild(box);
    draw('layers');
  },

  /* Training memory on one machine, by the ZeRO paper's count, as more of it is shared out. */
  'par-memory': (host) => {
    const f = UI.fig(host, { do: 'Share the training memory across machines', tag: 'Real maths' });
    const n = model().n;
    let stage: Stage = 0;
    let machines = 64;
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '8.6em' });
    const st = h('div.stat.two.mt');
    const gb = (bytes: number): string => {
      const x = bytes / 1e9;
      return x < 10 ? x.toFixed(1) : x < 100 ? String(Number(x.toFixed(1))) : x.toFixed(0);
    };

    const draw = (): void => {
      const m = memory(stage, machines, n);
      const all = memory(0, 1, n);
      const row = (t: string, v: number): { t: string; p: number; v: string } => ({ t, p: v, v: UI.num(Math.round(v)) });
      bars.set([row('numbers', m.numbers), row('slopes', m.slopes), row('rule’s memory', m.rule)], { max: all.rule });
      set(
        st,
        h('div', h('b', UI.num(Math.round(m.total))), h('span', 'bytes on each machine, our model')),
        h('div', h('b', gb(memory(stage, machines, PAPER_N).total) + ' GB'), h('span', 'the same for a model of 7.5 billion')),
      );
      const who = machines === 1 ? 'one machine' : `${machines} machines`;
      f.say(
        machines === 1
          ? `With one machine there is nobody to share with. It holds all ${b(UI.num(Math.round(m.total)))} bytes, whatever you pick.`
          : [
              `${who}, and every one holds everything: ${b(16)} bytes for each of our ${UI.num(n)} numbers. Most of it is the nudging rule’s memory.`,
              `The rule’s memory is cut into ${b(machines)} parts, one for each machine. That alone takes each machine from ${b(UI.num(all.total))} to ${b(UI.num(Math.round(m.total)))} bytes.`,
              `Now the slopes are shared out too: ${b(UI.num(Math.round(m.total)))} bytes on each machine. Every machine still holds all the numbers.`,
              `Each machine holds one part in ${b(machines)} of everything: ${b(UI.num(Math.round(m.total)))} bytes. It must ask the others for the rest when it needs it, which costs time.`,
            ][stage],
      );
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
    UI.add(f.side, [barBox, st, h('p.note.mt', 'Bytes as counted in the ZeRO paper, section 3.')]);
    draw();
  },

  /* What a forward run leaves behind for the backward run, and the trade that avoids keeping it. */
  'par-keep': (host) => {
    const f = UI.fig(host, { do: 'Choose what to keep from the forward run', tag: 'Real sizes' });
    const k = kept();
    const st = h('div.stat.two');

    const draw = (keep: 'all' | 'input'): void => {
      const n = keep === 'all' ? k.all : k.input;
      set(
        st,
        h('div', h('b', n), h('span', 'numbers kept for each token')),
        h('div', h('b', keep === 'all' ? 1 : 2), h('span', 'forward runs for each nudge')),
      );
      f.say(
        keep === 'all'
          ? `To find slopes, the backward run needs the values of the forward run. For “the cat sat on the”, which is ${k.tokens} tokens with the start mark, ours keeps ${b(k.all)} in-between numbers per token, before it scores any words.`
          : `Keep only the input vector, ${b(k.input)} numbers, and run forward again when the slopes are due. The second run gives the same values back. That trade is ${b('gradient checkpointing')}.`,
      );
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
    f.side.appendChild(st);
    draw('all');
  },
});
