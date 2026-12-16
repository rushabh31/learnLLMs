/**
 * Visuals for the lesson "pairs" (Learning from pairs). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import { BETA, BYSTANDER, CTX, DEFAULT, NUDGES, SEED, dpoRun, lossAt, pushAt, sigma, six } from './recipe';

const word = (i: number): string => LM.vocab[i];

/** The pair the reader made in the first figure, which the second one trains on. */
let pair: { chosen: number; rejected: number } = { ...DEFAULT };
let readerPair = false;
let pairChanged: (() => void) | null = null;

export default defineVisuals({
  /* Six endings the model wrote: the reader makes a pair out of two of them. */
  'pair-make': (host) => {
    const f = UI.fig(host, { do: 'Tap the ending you like best, then the one you like least', tag: 'real', say: 'right' });
    const p = model().next(CTX);
    let seed = SEED;
    let words = six(seed);
    let chosen: number | null = null;
    let rejected: number | null = null;
    const grid = h('div.six', { role: 'group', 'aria-label': 'Six endings' });
    const result = h('div.pair-choice', h('span', 'Choose'), h('span', 'Reject'));

    const save = (): void => {
      const next = chosen != null && rejected != null;
      if (next && chosen != null && rejected != null) pair = { chosen, rejected };
      else pair = { ...DEFAULT };
      if (next || readerPair) {
        readerPair = next;
        pairChanged?.();
      }
    };
    const tap = (i: number): void => {
      if (chosen === null || rejected !== null) {
        chosen = i;
        rejected = null;
      } else if (i === chosen) chosen = null;
      else rejected = i;
      save();
      draw();
      grid.querySelector<HTMLButtonElement>(`button[data-word='${i}']`)?.focus();
    };

    const draw = (): void => {
      set(
        result,
        h('span', chosen == null ? 'Choose' : '✓ ' + word(chosen)),
        h('span', rejected == null ? 'Reject' : '✗ ' + word(rejected)),
      );
      set(
        grid,
        words.map((i) => {
          const role = i === chosen ? 'best' : i === rejected ? 'least' : '';
          return h(
            'button' + (role ? '.' + role : ''),
            { type: 'button', 'aria-pressed': String(!!role), 'data-word': i, onclick: () => tap(i) },
            h('b', word(i)),
            h('span', role === 'best' ? '✓ chosen' : role === 'least' ? '✗ rejected' : 'Candidate'),
            h('small.pair-chance', { cls: 'depth-closer' }, pct(p[i])),
            h('small.pair-log', { cls: 'depth-full' }, `ln p ${Math.log(p[i]).toFixed(1)}`),
          );
        }),
      );
      const phase =
        chosen == null
          ? 'Choose an ending.'
          : rejected == null
            ? 'Choose one to reject.'
            : `Preference saved: ${word(chosen)} over ${word(rejected)}.`;
      f.say({
        idea: phase,
        closer:
          chosen == null || rejected == null
            ? 'The tile percentages show the model’s starting chances.'
            : `The starting model gave ${pct(p[chosen])} to ${word(chosen)} and ${pct(p[rejected])} to ${word(rejected)}.`,
        full:
          chosen == null || rejected == null
            ? 'Sampling proposes tiles. Your taps supply the preference.'
            : `Starting model odds (chosen/rejected): ${(p[chosen] / p[rejected]).toPrecision(3)} to 1. Your preference comes from the tap.`,
      });
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.toks(CTX.split(' '), { blank: '?' }),
        grid,
        h(
          'div.row',
          UI.btn(
            'Clear selection',
            () => {
              chosen = rejected = null;
              save();
              draw();
            },
            'ghost sm',
          ),
          UI.btn(
            'Roll six more',
            () => {
              words = six(++seed);
              chosen = rejected = null;
              save();
              draw();
            },
            'ghost',
          ),
        ),
      ),
    ]);
    UI.add(f.side, [result]);
    draw();
  },

  /* Train a copy of the model on the reader's pair, and watch a sentence the pair never mentions. */
  'pair-dpo': (host) => {
    const f = UI.fig(host, { do: 'Nudge the model with your pair', tag: 'real' });
    let beta: number = BETA.firm;
    let run = dpoRun(pair.chosen, pair.rejected, beta);
    let loop: Loop | null = null;
    const line = h('p.pair-line');
    const barBox = h('div');
    const laneLabels = [h('b'), h('b')];
    const lanes = laneLabels.map((label, i) =>
      h('div.pair-lane', h('span', i ? 'Rejected' : 'Chosen'), label, h('div.pair-track', h('i'), h('em', { cls: 'depth-closer' }))),
    );
    set(barBox, lanes);
    const st = h('div.stat');
    const gains = h('div.scientist-value', { cls: 'depth-full' });
    const rug0 = model().next(BYSTANDER.ctx)[BYSTANDER.word];
    const p0 = model().next(CTX);

    const paint = (): void => {
      const busy = !!loop?.on;
      // both words of the pair always have a bar, however unlikely they are
      const p = run.pol.next(CTX);
      laneLabels.forEach((label, j) => {
        const i = j ? pair.rejected : pair.chosen;
        label.textContent = `${word(i)} · ${pct(p[i])}`;
        lanes[j].style.setProperty('--start', 100 * p0[i] + '%');
        lanes[j].style.setProperty('--live', 100 * p[i] + '%');
      });
      set(
        st,
        h('div', h('b', run.loss().toFixed(2)), h('span', 'loss on the pair')),
        h('div', h('b', run.nudges), h('span', 'nudges')),
        h('div', h('b', pct(run.pol.next(BYSTANDER.ctx)[BYSTANDER.word])), h('span', 'rug, after the dog')),
      );
      go.disabled = busy || run.nudges >= NUDGES;
      go.textContent = busy ? 'Nudging…' : run.nudges >= NUDGES ? `${NUDGES} nudges done` : 'Nudge 10 times';
      const c = pair.chosen;
      const r = pair.rejected;
      const rug = run.pol.next(BYSTANDER.ctx)[BYSTANDER.word];
      gains.textContent = `Log gains · ${Math.log(p[c] / p0[c]).toFixed(2)} / ${Math.log(p[r] / p0[r]).toFixed(2)} · β ${beta}`;
      f.say({
        idea: `Training asks ${word(c)} to gain more than ${word(r)}. ${run.nudges} nudges so far.`,
        closer: `${word(c)}: ${pct(p0[c])} → ${pct(p[c])}. Dog’s rug: ${pct(rug0)} → ${pct(rug)}.`,
        full: `Log gains: ${Math.log(p[c] / p0[c]).toFixed(2)} and ${Math.log(p[r] / p0[r]).toFixed(2)}. Difference ${run.lead().toFixed(2)}, β = ${beta}.`,
      });
    };

    const reset = (): void => {
      loop?.stop();
      loop = null;
      run = dpoRun(pair.chosen, pair.rejected, beta);
      line.textContent = `${readerPair ? 'Your pair' : 'Example pair'}: prefer ${word(pair.chosen)} over ${word(pair.rejected)}.`;
      paint();
    };

    const press = (): void => {
      const to = run.nudges + 10;
      const finish = (): void => {
        loop?.stop();
        loop = null;
        while (run.nudges < to) run.step();
        paint();
      };
      if (!UI.motion()) return finish();
      loop = UI.loop(host, () => {
        run.step();
        if (run.nudges < to) return paint();
        finish();
        return false;
      });
      loop.stopped = finish;
      paint();
    };

    const go = UI.btn('Nudge 10 times', press, 'go');
    UI.add(f.body, [
      h(
        'div.stack',
        line,
        UI.seg<number>(
          [
            [BETA.firm, 'Firm leash'],
            [BETA.loose, 'Loose leash'],
          ],
          beta,
          (v) => {
            beta = v;
            reset();
          },
          { label: 'Leash' },
        ),
        h('div.row', go, UI.btn('Start again', reset, 'ghost')),
      ),
    ]);
    UI.add(f.side, [barBox, st, gains]);
    pairChanged = reset;
    reset();
  },

  /* The loss and the push of a pair, against its lead. */
  'pair-lead': (host) => {
    const f = UI.fig(host, { do: 'Slide the lead and watch the push fade', tag: 'Real maths' });
    let lead = 0;
    let beta: number = BETA.firm;
    const bars = UI.bars(f.side, { lw: '3em' });
    const chartBox = h('div.pad.mt');
    const probability = h('b.scientist-value', { cls: 'depth-full' });
    UI.add(f.side, [chartBox, probability]);

    const draw = (): void => {
      const loss = lossAt(lead, beta);
      const push = pushAt(lead, beta);
      probability.textContent = `σ · ${sigma(lead, beta).toFixed(3)}`;
      bars.set(
        [
          { t: 'loss', p: loss, v: loss.toFixed(2) },
          { t: 'push', p: push, v: push.toFixed(2) },
        ],
        { max: lossAt(-3, BETA.firm) },
      );
      const ch = UI.chart({
        w: 340,
        h: 118,
        x: [-3, 5],
        y: [0, 3.2],
        xt: [-3, 0, 5],
        xf: (t) => String(t).replace('-', '−'),
        yt: [0, 1, 2, 3],
        xl: '',
        yl: 'loss by lead',
        label: 'The loss of a pair against its lead',
      });
      ch.line(Array.from({ length: 81 }, (_, i) => [-3 + i / 10, lossAt(-3 + i / 10, beta)] as const));
      const x0 = Math.max(-3, lead - 0.55);
      const x1 = Math.min(5, lead + 0.55);
      ch.g.appendChild(
        s('line', {
          class: 'depth-closer',
          x1: ch.sx(x0),
          x2: ch.sx(x1),
          y1: ch.sy(loss - (x0 - lead) * push),
          y2: ch.sy(loss - (x1 - lead) * push),
          stroke: 'var(--ink)',
          'stroke-width': 2,
          'stroke-dasharray': '4 3',
        }),
      );
      ch.dot(lead, loss, 5);
      set(chartBox, ch.el);
      f.say({
        idea:
          lead === 0
            ? 'Zero relative lead. Loss is about 0.69.'
            : lead < 0
              ? 'Negative relative lead. The rejected ending gained more.'
              : 'Positive relative lead. The chosen ending gained more.',
        closer: `At lead ${lead.toFixed(1)}, loss is ${loss.toFixed(2)} and push is ${push.toFixed(2)}.`,
        full: `σ(${beta} × ${lead.toFixed(1)}) = ${sigma(lead, beta).toFixed(3)}. Push = β × (1 − σ) = ${push.toFixed(3)}.`,
      });
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.slider({
          label: 'Lead',
          min: -3,
          max: 5,
          step: 0.1,
          value: 0,
          fmt: (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1),
          lo: 'wrong way round',
          hi: 'clearly right',
          on: (v) => {
            lead = v;
            draw();
          },
        }).el,
        UI.seg<number>(
          [
            [BETA.firm, 'Firm, β = 1'],
            [BETA.loose, 'Loose, β = 0.2'],
          ],
          beta,
          (v) => {
            beta = v;
            draw();
          },
          { wrap: true, label: 'Leash' },
        ),
      ),
    ]);
    draw();
  },
});
