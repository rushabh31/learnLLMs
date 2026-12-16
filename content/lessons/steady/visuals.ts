/**
 * Visuals for the lesson "steady" (Steady training). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, s, set, type Loop, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import { BATCHES, NUDGES, PEAK, PLAIN, SEEDS, TRIES, WARM, likeness, limitRun, shapeRun, stepAt, type Run, type Shape } from './recipe';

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

    const schedule = s('path', { fill: 'none', stroke: 'var(--deep)', 'stroke-width': 2 });
    const scheduleDot = s('circle', { r: 4, fill: 'var(--mark)', stroke: 'var(--ink)' });
    const profileRail = s(
      'svg',
      { viewBox: '0 0 320 39', width: '100%', role: 'img', 'aria-label': 'Step size schedule above the loss chart' },
      s('path', { d: 'M10 33 H310', stroke: 'var(--ink3)', 'stroke-dasharray': '3 3' }),
      schedule,
      scheduleDot,
    );
    const cursorValue = h('span.scientist-value', { cls: 'depth-full' });
    const runStage = h('span.scientist-value', { cls: 'depth-closer' });
    const lastBySeed = new Map<number, { shape: Shape; loss: number }>();
    const draw = (): void => {
      c.clear();
      const L = run?.losses ?? [];
      if (L.length) c.line(L.map((l, i) => [i + 1, l] as Pt));
      const out = L.findIndex((l) => l > 12);
      if (out >= 0) c.text(out + (out > NUDGES / 2 ? -4 : 8), 4.6, 'off the top', 'svgt', out > NUDGES / 2 ? 'end' : 'start');
      go.disabled = !!run && !run.done;
      go.textContent = !run ? 'Train' : run.done ? 'Start again' : 'Training…';
      const at = L.length;
      const shownStep = stepAt(shape, Math.max(at, 1));
      cursorValue.textContent = `Step · ${shownStep.toFixed(3)}`;
      runStage.textContent = `Nudge · ${at}/${NUDGES}`;
      const profile = Array.from({ length: 61 }, (_, i) => {
        const x = 10 + i * 5;
        return [x, 31 - (23 * stepAt(shape, Math.max(1, i * 5))) / PEAK];
      });
      schedule.setAttribute('d', profile.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' '));
      scheduleDot.setAttribute('cx', String(10 + at));
      scheduleDot.setAttribute('cy', String(31 - (23 * shownStep) / PEAK));
      if (at)
        c.g.appendChild(s('line', { x1: c.sx(at), x2: c.sx(at), y1: 10, y2: c.sy(0), stroke: 'var(--ink3)', 'stroke-dasharray': '3 3' }));
      if (run?.done) {
        const previous = lastBySeed.get(seed);
        if (previous && previous.shape !== shape) c.dot(NUDGES, previous.loss, 4).style.fill = 'var(--card)';
      }
      const end = run?.done ? run.loss() : null;
      f.say({
        idea: !run
          ? 'The top rail shows the chosen schedule. Train to see the loss below.'
          : run.done
            ? 'The schedule finished. Compare from the same start.'
            : `Training nudge ${at} of ${NUDGES}.`,
        closer: `The ${shape === 'constant' ? 'constant' : 'warmup'} schedule ${shape === 'constant' ? 'starts at the peak' : 'reaches the peak after ' + WARM + ' nudges'}.`,
        full: `At nudge ${at || 1}: step ${shownStep.toFixed(3)}${end == null ? '.' : ', final library loss ' + end.toFixed(3) + '.'}`,
      });
    };

    const reset = (): void => {
      loop?.stop();
      if (run?.done) lastBySeed.set(seed, { shape, loss: run.loss() });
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
            reset();
            shape = v;
            draw();
          },
          { wrap: true, label: 'Step size over time' },
        ),
        seedChips(seed, (v) => {
          reset();
          seed = v;
          draw();
        }),
        h('div.row', go),
      ),
    ]);
    UI.add(f.side, [h('div.steady-profile', h('b', 'Step size'), profileRail), c.el, runStage, cursorValue]);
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
    const gaugeKey = h('span.scientist-value', { cls: 'depth-closer' }, 'Dashed raw · solid applied');
    const factor = h('span.scientist-value', { cls: 'depth-full' });
    const gauge = h('div.steady-gauge', { role: 'img' }, h('i.raw'), h('i.applied'), h('em'));

    const draw = (): void => {
      go.disabled = !!run && !run.done;
      go.textContent = !run ? 'Train' : run.done ? 'Start again' : 'Training…';
      const raw = run?.norms.at(-1);
      const finite = raw != null && Number.isFinite(raw);
      const finiteNorms = run?.norms.filter(Number.isFinite) ?? [];
      const peak = Math.max(0, ...finiteNorms);
      gaugeKey.textContent = `Raw (dashed) · applied (solid)${peak ? ' · peak ' + peak.toPrecision(2) : ''}`;
      factor.textContent = limit && peak ? `Peak scale · ${Math.min(1, limit / peak).toFixed(3)}` : '';
      const scale = Math.max(limit * 1.4, finite ? raw : peak, 1);
      const now = finite ? raw : raw == null ? 0 : peak;
      gauge.style.setProperty('--raw', (100 * now) / scale + '%');
      gauge.style.setProperty('--applied', (100 * (limit ? Math.min(now, limit) : now)) / scale + '%');
      gauge.style.setProperty('--cap', limit ? (100 * limit) / scale + '%' : '100%');
      gauge.classList.toggle('has-cap', limit > 0);
      gauge.setAttribute(
        'aria-label',
        raw == null ? 'Slope gauge awaiting training' : `Raw slope: ${finite ? raw.toPrecision(3) : 'nonfinite'}, cap: ${limit || 'none'}`,
      );
      if (run && limit) {
        const c = UI.chart({
          h: 120,
          x: [0, NUDGES],
          y: [0, 4],
          yt: [0, 2, 4],
          xt: [0, 100, 200, 300],
          yl: 'loss',
          label: 'Loss with slope limit',
        });
        if (run.losses.length) c.line(run.losses.map((l, i) => [i + 1, l] as Pt));
        set(out, c.el);
      } else set(out, h('b', raw == null ? 'Awaiting first slope' : finite ? `Raw slope · ${raw.toPrecision(3)}` : 'Nonfinite slope'));
      f.say({
        idea:
          run?.done && !Number.isFinite(run.losses.at(-1))
            ? 'The run broke. Its loss is no longer finite.'
            : limit
              ? `The solid bar stops at the cap of ${limit}.`
              : 'With no cap the full slope is used.',
        closer: `Finite slope peak: ${peak.toPrecision(3)}. ${!run ? 'Waiting to train.' : !run.done ? 'Training.' : Number.isFinite(run.losses.at(-1)) ? 'Finished with finite loss.' : 'The run broke.'}`,
        full:
          limit > 0 && peak > 0
            ? `At the finite peak, min(1, ${limit}/${peak.toPrecision(3)}) = ${Math.min(1, limit / peak).toFixed(3)}.`
            : 'No clipping factor has been applied.',
      });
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
    UI.add(f.side, [gauge, out, gaugeKey, factor]);
    draw();
  },

  /* How well a batch of each size agrees with the whole library about which way is downhill. */
  'steady-batch': (host) => {
    const f = UI.fig(host, { do: 'Change how many sentences go into one nudge', tag: 'real' });
    const sentences = LM.library().length;
    const batchArrow = s('path', { d: 'M40 93 H155 m-10 -5 10 5 -10 5', fill: 'none', stroke: 'var(--deep)', 'stroke-width': 3 });
    const arrows = s(
      'svg',
      {
        viewBox: '0 0 265 115',
        width: '100%',
        role: 'img',
        'aria-label': 'Dashed whole-library direction and solid representative batch direction',
      },
      s('path', { d: 'M40 93 H155 m-10 -5 10 5 -10 5', fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }),
      batchArrow,
      s('text', { x: 163, y: 99, class: 'svgt' }, 'Library'),
      s('text', { x: 43, y: 20, class: 'svgt' }, 'Batch'),
    );

    const st = h('div.stat.two.mt', { cls: 'depth-closer' });
    const angleKey = h('b.scientist-value', { cls: 'depth-full' });

    const draw = (n: number): void => {
      const passes = Math.ceil(sentences / n);
      set(
        st,
        h('div', h('b', UI.num(passes)), h('span', 'nudges in one pass')),
        h('div', h('b', n), h('span', n === 1 ? 'sentence read per nudge' : 'sentences read per nudge')),
      );
      const cosine = likeness(n);
      const theta = Math.acos(UI.clamp(cosine, -1, 1));
      const degrees = (theta * 180) / Math.PI;
      angleKey.textContent = `Angle · ${degrees.toFixed(1)}°`;
      arrows.setAttribute(
        'aria-label',
        `${n} sentences in the batch; angle ${degrees.toFixed(1)} degrees; mean cosine ${cosine.toFixed(3)}`,
      );
      batchArrow.setAttribute('transform', `rotate(${(-theta * 180) / Math.PI} 40 93)`);
      f.say({
        idea:
          n === 1
            ? 'A single sentence points well away from the library direction.'
            : 'This batch points closer to the library direction than one sentence does.',
        closer: `${n} ${n === 1 ? 'sentence' : 'sentences'} per update, about ${passes} updates per pass.`,
        full: `Average cosine over ${TRIES} sampled batches: ${cosine.toFixed(3)}. Representative angle: ${((theta * 180) / Math.PI).toFixed(1)}°.`,
      });
    };

    UI.add(f.body, [
      h('div.pad-h', 'Sentences in a batch'),
      UI.chips<number>(BATCHES, BATCHES[0], draw, { label: 'Sentences in a batch' }),
    ]);
    UI.add(f.side, [arrows, st, angleKey]);
    draw(BATCHES[0]);
  },

  /* How far the numbers travel in the first 30 nudges, with and without easing in. */
  'steady-first': (host) => {
    const f = UI.fig(host, { do: 'Compare how far the numbers travel at the start', tag: 'real' });
    const N = WARM;
    let seed = 4;
    let selected = 10;
    const cached = new Map<string, Pt[]>();
    const box = h('div');
    const comparison = h('b.scientist-value', { cls: 'depth-closer' });
    const gapValue = h('b.scientist-value', { cls: 'depth-full' });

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
        const key = seed + shape;
        let pts = cached.get(key);
        if (!pts) {
          const run = shapeRun(shape, seed);
          pts = [[0, 0]];
          for (let i = 1; i <= N; i++) pts.push([i, run.run(1).moved()]);
          cached.set(key, pts);
        }
        at10[shape] = pts[selected][1];
        c.line(pts, shape === 'constant' ? 'ln' : 'ln2');
        if (shape === 'constant') c.text(2, 0.285, 'constant: solid', 'svgt');
        else c.text(N, 0.03, 'ease in: dashed', 'svgt', 'end');
      }
      c.g.appendChild(
        s('line', {
          class: 'ax',
          x1: c.sx(selected),
          x2: c.sx(selected),
          y1: c.sy(at10.warm),
          y2: c.sy(at10.constant),
          stroke: 'var(--ink)',
          'stroke-width': 2,
        }),
      );
      c.dot(selected, at10.constant, 4.5);
      c.dot(selected, at10.warm, 4.5);
      set(box, c.el);
      comparison.textContent = `Movement · ${at10.constant.toFixed(3)} / ${at10.warm.toFixed(3)}`;
      gapValue.textContent = `Gap · ${(at10.constant - at10.warm).toFixed(3)}`;
      f.say({
        idea: `At nudge ${selected}, both runs started with the same weights.`,
        closer: `Mean movement: ${at10.constant.toFixed(3)} constant, ${at10.warm.toFixed(3)} easing in.`,
        full: `Mean movement gap at ${selected}: ${at10.constant.toFixed(3)} − ${at10.warm.toFixed(3)} = ${(at10.constant - at10.warm).toFixed(3)} per weight.`,
      });
    };

    UI.add(f.body, [
      seedChips(seed, (v) => {
        seed = v;
        draw(seed);
      }),
      UI.slider({
        label: 'Compare nudge',
        min: 0,
        max: N,
        value: selected,
        on: (v) => {
          selected = v;
          draw(seed);
        },
      }).el,
    ]);
    UI.add(f.side, [box, comparison, gapValue]);
    draw(4);
  },
});
