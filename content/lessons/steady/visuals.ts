/**
 * Visuals for the lesson "steady" (Steady training). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, s, set, type Loop, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import {
  BATCH,
  BATCHES,
  NUDGES,
  PEAK,
  PLAIN,
  SEEDS,
  SETTLED,
  TRIES,
  WARM,
  likeness,
  limitRun,
  shapeRun,
  stepAt,
  worst,
  type Run,
  type Shape,
} from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';

/** Nudge in small bites so the curve draws itself; with reduced motion, all at once. */
function train(host: HTMLElement, run: Run, per: number, draw: () => void, left: () => void): Loop | null {
  if (!UI.motion()) {
    run.run();
    draw();
    return null;
  }
  const loop = UI.loop(host, () => {
    run.run(per);
    draw();
    return !run.done;
  });
  loop.stopped = left;
  return loop;
}

const seedChips = (value: number, on: (v: number) => void): HTMLElement =>
  h('div.seeds', h('span.note', 'Start'), UI.chips<number>(SEEDS, value, on, { label: 'Starting point' }));

export default defineVisuals({
  /* The same training three times, with only the shape of the step size over time changed. */
  'steady-shape': (host) => {
    const f = UI.fig(host, { do: 'Pick a shape for the step size, then train', tag: 'real' });
    let shape: Shape = 'constant';
    let seed = 4;
    let run: Run | null = null;
    let loop: Loop | null = null;

    const c = UI.chart({
      h: 150,
      x: [0, NUDGES],
      y: [0, 12],
      yt: [0, 4, 8, 12],
      xt: [0, 100, 200, 300],
      yl: 'loss',
      label: 'The loss at each nudge',
    });

    const draw = (): void => {
      c.clear();
      // the step size itself, dashed, in the upper half: PEAK is drawn at 10
      const step: Pt[] = Array.from({ length: NUDGES }, (_, i) => [i + 1, 6 + (stepAt(shape, i + 1) / PEAK) * 4]);
      c.line(step, 'ln2');
      c.text(shape === 'constant' ? 6 : 58, 10.6, 'step ' + PEAK, 'svgm');
      const L = run?.losses ?? [];
      if (L.length) c.line(L.map((l, i) => [i + 1, l] as Pt));
      const out = L.findIndex((l) => l > 12);
      if (out >= 0) c.text(out + (out > NUDGES / 2 ? -4 : 8), 4.6, 'off the top', 'svgt', out > NUDGES / 2 ? 'end' : 'start');
      go.disabled = !!run && !run.done;
      go.textContent = !run ? 'Train' : run.done ? 'Start again' : 'Training…';
      if (!run) {
        f.say(
          shape === 'constant'
            ? `The dashed line is the step size: the full ${b(PEAK)} from the first nudge. Will the loss come down calmly? Guess, then train.`
            : shape === 'warm'
              ? `Now the dashed line climbs: tiny first nudges, the full ${b(PEAK)} from nudge ${WARM}. Calmer or not? Guess, then train.`
              : `Up over ${WARM} nudges, then all the way back down. Same top step. Guess how it ends, then train.`,
        );
      } else if (!run.done) {
        f.say(`Training from the same random numbers: nudge ${L.length} of ${NUDGES}.`);
      } else {
        const top = worst(L);
        const end = run.loss();
        const hi = b(top.toFixed(1));
        const last = b(end.toFixed(2));
        f.say(
          shape === 'warm'
            ? `The step grew over the first ${WARM} nudges. After nudge ${SETTLED} the loss was never worse than ${hi}, and it ended at ${last}. Same top step, no lurch.`
            : shape === 'warmDecay'
              ? `Easing in, then shrinking the step. Calm all the way, and it ends at ${last}: the lowest of the three shapes from this start.`
              : top < 2
                ? `This starting point survives a constant step: it ends at ${last}. Try the others. A recipe that works once is not a safe recipe.`
                : end < 2
                  ? `Full step from the first nudge. The loss fell, then shot up to ${hi}. It found its way back, and ended at ${last}.`
                  : `Full step from the first nudge. The loss blew up to ${hi} and the run never recovered: it ends at ${last}.`,
        );
      }
    };

    const reset = (): void => {
      loop?.stop();
      run = null;
      draw();
    };

    const go = UI.btn(
      'Train',
      () => {
        if (run) return reset();
        run = shapeRun(shape, seed);
        loop = train(host, run, 8, draw, reset);
        if (loop) draw();
      },
      'go',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        UI.seg<Shape>(
          [
            ['constant', 'Constant'],
            ['warm', 'Ease in'],
            ['warmDecay', 'Ease in and out'],
          ],
          shape,
          (v) => {
            shape = v;
            reset();
          },
          { wrap: true, label: 'Step size over time' },
        ),
        seedChips(seed, (v) => {
          seed = v;
          reset();
        }),
        h('div.row', go),
      ),
    ]);
    f.side.appendChild(c.el);
    draw();
  },

  /* Plain nudges that blow up, and the same nudges with a limit on the slope size. */
  'steady-limit': (host) => {
    const f = UI.fig(host, { do: 'Train with no limit, then switch the limit on', tag: 'real' });
    const SEED = 4;
    let limit = 0;
    let run: Run | null = null;
    let loop: Loop | null = null;
    const out = h('div');

    const size = (x: number): string => {
      if (!Number.isFinite(x)) return 'not a number';
      if (x < 100) return x.toFixed(1);
      if (x < 1e6) return UI.num(Math.round(x));
      const e = Math.floor(Math.log10(x));
      return (x / 10 ** e).toFixed(1) + ' × 10<sup>' + e + '</sup>';
    };

    const draw = (): void => {
      go.disabled = !!run && !run.done;
      go.textContent = !run ? 'Train' : run.done ? 'Start again' : 'Training…';
      if (!run) {
        set(out, null);
        f.say(
          limit
            ? `Same model, same batches, same step. But now any slope longer than ${b(limit)} is scaled down to ${b(limit)} first. Train.`
            : `A fresh model and the plain rule: move every number by ${PLAIN.lr} times its slope. Nothing stops a big nudge. Train.`,
        );
      } else if (!limit) {
        const rows = run.norms.map((n, i) => {
          const row = h('div', h('span', 'nudge ' + (i + 1)), h('b'));
          row.lastElementChild!.innerHTML = size(n);
          return row;
        });
        set(out, h('div.pad.sizes', h('div.pad-h', 'Slope size'), rows));
        f.say(
          run.done
            ? `By nudge ${b(run.losses.length)} the loss is not a number any more. One oversized nudge made the next slope bigger, and that one bigger still, until the numbers overflowed.`
            : 'Training. Watch the size of the slope.',
        );
      } else {
        const c = UI.chart({
          h: 150,
          x: [0, NUDGES],
          y: [0, 4],
          yt: [0, 2, 4],
          xt: [0, 100, 200, 300],
          yl: 'loss',
          label: 'The loss at each nudge, with the limit on',
        });
        if (run.losses.length) c.line(run.losses.map((l, i) => [i + 1, l] as Pt));
        set(out, c.el);
        f.say(
          run.done
            ? `Every slope longer than ${b(limit)} was scaled down to ${b(limit)}. The biggest one the model met was ${b(Math.max(...run.norms).toFixed(1))}. The run finished at a loss of ${b(run.loss().toFixed(2))}.`
            : `Training with the limit on: nudge ${run.losses.length} of ${NUDGES}.`,
        );
      }
    };

    const reset = (): void => {
      loop?.stop();
      run = null;
      draw();
    };

    const go = UI.btn(
      'Train',
      () => {
        if (run) return reset();
        const r = (run = limitRun(limit, SEED));
        if (limit || !UI.motion()) {
          loop = train(host, r, 8, draw, reset);
          if (loop) draw();
        } else {
          // the whole run is a handful of nudges: show them one by one, slowly enough to read
          let frame = 0;
          loop = UI.loop(host, () => {
            if (frame++ % 18 === 0) {
              r.run(1);
              draw();
            }
            return !r.done;
          });
          loop.stopped = reset;
          draw();
        }
      },
      'go',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        h(
          'div.row',
          h('span.note', 'Limit on the slope'),
          UI.seg<number>(
            [
              [0, 'None'],
              [PLAIN.limit, String(PLAIN.limit)],
            ],
            limit,
            (v) => {
              limit = v;
              reset();
            },
            { label: 'Limit on the slope' },
          ),
        ),
        h('p.note', `Plain nudges, step ${PLAIN.lr}. Not our usual rule.`),
        h('div.row', go),
      ),
    ]);
    f.side.appendChild(out);
    draw();
  },

  /* How well a batch of each size agrees with the whole library about which way is downhill. */
  'steady-batch': (host) => {
    const f = UI.fig(host, { do: 'Change how many sentences go into one nudge', tag: 'real' });
    const sentences = LM.library().length;
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '0em' });
    const st = h('div.stat.two.mt');
    const agree = (n: number): string => {
      const p = likeness(n) * 100;
      return (p > 99 ? p.toFixed(1) : p.toFixed(0)) + '%';
    };

    const draw = (n: number): void => {
      const passes = Math.ceil(sentences / n);
      bars.set([{ t: '', p: likeness(n), v: agree(n), cls: 'hot' }]);
      set(
        st,
        h('div', h('b', UI.num(passes)), h('span', 'nudges in one pass')),
        h('div', h('b', n), h('span', n === 1 ? 'sentence read per nudge' : 'sentences read per nudge')),
      );
      f.say(
        n === 1
          ? `One sentence a nudge. Its idea of downhill agrees with the whole library’s only ${b(agree(n))}. Quick and jittery: ${b(passes)} nudges to read everything once.`
          : n < BATCH
            ? `${b(n)} sentences a nudge, and they agree with the library ${b(agree(n))}. Some of the odd ones cancel out. ${b(passes)} nudges a pass.`
            : n === BATCH
              ? `${b(agree(n))} agreement, and ${b(passes)} nudges a pass. This is the batch our model was trained with.`
              : `${b(agree(n))}. ${b(n / BATCH + ' times')} the sentences of a batch of ${BATCH}, held in memory at once, for very little extra steadiness.`,
      );
    };

    UI.add(f.body, [
      h('div.pad-h', 'Sentences in a batch'),
      UI.chips<number>(BATCHES, BATCHES[0], draw, { label: 'Sentences in a batch' }),
    ]);
    UI.add(f.side, [
      h('div.pad', h('div.pad-h', 'Agrees with the whole library'), barBox, h('p.note', `An average over ${TRIES} random batches.`)),
      st,
    ]);
    draw(BATCHES[0]);
  },

  /* How far the numbers travel in the first 30 nudges, with and without easing in. */
  'steady-first': (host) => {
    const f = UI.fig(host, { do: 'Compare how far the numbers travel at the start', tag: 'real' });
    const N = WARM;
    const box = h('div');

    const draw = (seed: number): void => {
      const c = UI.chart({
        h: 160,
        pl: 30,
        x: [0, N],
        y: [0, 0.3],
        yt: [0, 0.1, 0.2, 0.3],
        xt: [0, 10, 20, 30],
        label: 'How far a number has moved, on average, over the first 30 nudges',
      });
      const at10: Record<string, number> = {};
      for (const shape of ['constant', 'warm'] as const) {
        const run = shapeRun(shape, seed);
        const pts: Pt[] = [[0, 0]];
        for (let i = 1; i <= N; i++) {
          pts.push([i, run.run(1).moved()]);
          if (i === 10) at10[shape] = run.moved();
        }
        c.line(pts, shape === 'constant' ? 'ln' : 'ln2');
        if (shape === 'constant') c.text(2, 0.285, 'constant: solid', 'svgt');
        else c.text(N, 0.03, 'ease in: dashed', 'svgt', 'end');
      }
      c.g.appendChild(s('line', { class: 'ax', x1: c.sx(10), x2: c.sx(10), y1: c.sy(0), y2: c.sy(at10.constant) }));
      c.dot(10, at10.constant, 4.5);
      c.dot(10, at10.warm, 4.5);
      set(box, c.el);
      const w = new LM.Model(seed).w;
      const size = w.reduce((a, v) => a + Math.abs(v), 0) / w.length;
      f.say(
        `After 10 nudges a typical number has moved ${b(at10.constant.toFixed(2))} with a constant step and ${b(at10.warm.toFixed(2))} when easing in. It started about ${b(size.toFixed(2))} from zero.`,
      );
    };

    UI.add(f.body, [seedChips(4, draw)]);
    f.side.appendChild(box);
    draw(4);
  },
});
