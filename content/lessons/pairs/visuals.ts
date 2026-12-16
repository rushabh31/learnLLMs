/**
 * Visuals for the lesson "pairs" (Learning from pairs). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import { BETA, BYSTANDER, CTX, DEFAULT, NUDGES, SEED, dpoRun, lossAt, pushAt, six } from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';
const word = (i: number): string => LM.vocab[i];

/** The pair the reader made in the first figure, which the second one trains on. */
let pair: { chosen: number; rejected: number } = { ...DEFAULT };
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
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });

    const tap = (i: number): void => {
      if (chosen === null || rejected !== null) {
        chosen = i;
        rejected = null;
      } else if (i === chosen) chosen = null;
      else {
        rejected = i;
        pair = { chosen, rejected: i };
        pairChanged?.();
      }
      draw();
    };

    const draw = (): void => {
      set(
        grid,
        words.map((i) => {
          const role = i === chosen ? 'best' : i === rejected ? 'least' : '';
          return h(
            'button' + (role ? '.' + role : ''),
            { type: 'button', 'aria-pressed': String(!!role), onclick: () => tap(i) },
            h('b', word(i)),
            h('span', role === 'best' ? '✓ chosen' : role === 'least' ? '✗ rejected' : ' '),
          );
        }),
      );
      bars.set(words.map((i) => ({ t: word(i), p: p[i], cls: i === chosen ? 'hot' : '' })));
      if (chosen === null) return f.say('Six endings the model wrote. Which do you like best?');
      if (rejected === null) return f.say(`Chosen: ${b(word(chosen))}. Now the one you like least.`);
      f.say(
        `One pair: ${b(word(chosen))}, not ${b(word(rejected))}. The model gave ${word(rejected)} ${b(pct(p[rejected]))} and ${word(chosen)} ${b(pct(p[chosen]))}. ` +
          (p[chosen] < p[rejected] ? 'Your taste and its habits disagree, so there is something to teach.' : 'It already leans your way.'),
      );
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.toks(CTX.split(' '), { blank: '?' }),
        grid,
        h(
          'div.row',
          UI.btn(
            'Roll six more',
            () => {
              words = six(++seed);
              chosen = rejected = null;
              draw();
            },
            'ghost',
          ),
        ),
      ),
    ]);
    UI.add(f.side, [h('div.pad-h', 'How likely the model finds each'), barBox]);
    draw();
  },

  /* Train a copy of the model on the reader's pair, and watch a sentence the pair never mentions. */
  'pair-dpo': (host) => {
    const f = UI.fig(host, { do: 'Nudge the model with your pair', tag: 'real' });
    let beta: number = BETA.firm;
    let run = dpoRun(pair.chosen, pair.rejected, beta);
    /** whether the chosen word was behind the rejected one before the last press */
    let wasBehind = false;
    let loop: Loop | null = null;
    const line = h('p.pair-line');
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const st = h('div.stat');
    const rug0 = model().next(BYSTANDER.ctx)[BYSTANDER.word];
    const p0 = model().next(CTX);

    const sentence = (): string => {
      const p = run.pol.next(CTX);
      const [C, R] = [word(pair.chosen), word(pair.rejected)];
      const [c, r] = [p[pair.chosen], p[pair.rejected]];
      const loss = run.loss().toFixed(2);
      const rug = run.pol.next(BYSTANDER.ctx)[BYSTANDER.word];
      if (loop?.on) return `Nudging: ${C} ${b(pct(c))}, ${R} ${b(pct(r))}.`;
      if (run.nudges === 0)
        return `No nudges yet. The pair’s loss is ${b(loss)}: the model does not yet prefer either more than it did at the start. ${C} has ${b(pct(c))}, ${R} has ${b(pct(r))}.`;
      if (wasBehind && c > r) return `${b(C)} has overtaken ${b(R)}: ${b(pct(c))} to ${b(pct(r))}. One pair did that.`;
      if (p0[pair.chosen] > p0[pair.rejected])
        return `${b(C)} was already ahead. The pair still pulls them apart: ${C} ${b(pct(c))}, ${R} ${b(pct(r))}. Loss ${b(loss)}.`;
      if (run.nudges >= NUDGES) {
        const moved = Math.abs(rug - rug0) >= 0.03;
        if (beta === BETA.loose)
          return `${C} ${b(pct(c))}, ${R} ${b(pct(r))}. ${moved ? `Rug after the dog: ${pct(rug0)} to ${b(pct(rug))}. ` : ''}The loose leash keeps pulling: the loss is still ${b(loss)}.`;
        return moved
          ? `${C} ${b(pct(c))}, ${R} ${b(pct(r))}. And look at the dog: rug went from ${pct(rug0)} to ${b(pct(rug))}, though no pair mentioned a dog. Teaching one preference moved another.`
          : `${C} ${b(pct(c))}, ${R} ${b(pct(r))}. The dog’s sentence has barely moved: this pair kept to itself.`;
      }
      return `${C} ${b(pct(c))}, ${R} ${b(pct(r))}. The loss fell to ${b(loss)}.`;
    };

    const paint = (): void => {
      const busy = !!loop?.on;
      // both words of the pair always have a bar, however unlikely they are
      const p = run.pol.next(CTX);
      const both = [pair.chosen, pair.rejected];
      const rest = LM.top(p, LM.V).filter((t) => !both.includes(t.i));
      const shown = [...both, ...rest.slice(0, 3).map((t) => t.i)].sort((x, y) => p[y] - p[x]);
      bars.set(shown.map((i) => ({ t: word(i), p: p[i], cls: i === pair.chosen ? 'hot' : '' })));
      set(
        st,
        h('div', h('b', run.loss().toFixed(2)), h('span', 'loss on the pair')),
        h('div', h('b', run.nudges), h('span', 'nudges')),
        h('div', h('b', pct(run.pol.next(BYSTANDER.ctx)[BYSTANDER.word])), h('span', 'rug, after the dog')),
      );
      go.disabled = busy || run.nudges >= NUDGES;
      go.textContent = busy ? 'Nudging…' : run.nudges >= NUDGES ? `${NUDGES} nudges done` : 'Nudge 10 times';
      f.say(sentence());
    };

    const reset = (): void => {
      loop?.stop();
      loop = null;
      run = dpoRun(pair.chosen, pair.rejected, beta);
      wasBehind = false;
      line.innerHTML = `Your pair: ${b(word(pair.chosen))}, not ${b(word(pair.rejected))}.`;
      paint();
    };

    const press = (): void => {
      const p = run.pol.next(CTX);
      wasBehind = p[pair.chosen] < p[pair.rejected];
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
    UI.add(f.side, [barBox, st]);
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
    f.side.appendChild(chartBox);

    const draw = (): void => {
      const loss = lossAt(lead, beta);
      const push = pushAt(lead, beta);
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
      ch.dot(lead, loss, 5);
      set(chartBox, ch.el);
      const nums = `Loss ${b(loss.toFixed(2))}, push ${b(push.toFixed(2))}.`;
      const size = `${lead < 0 ? '−' : ''}${Math.abs(lead).toFixed(1)}`;
      f.say(
        lead === 0
          ? `No lead yet. ${nums}`
          : lead < 0
            ? `The pair is the wrong way round. ${nums} The push is ${push / beta > 0.8 ? 'close to its largest' : 'larger than at the start'}.`
            : `A lead of ${b(size)}. ${nums} ${push / beta < 0.1 ? 'Almost nothing left to learn from this pair.' : 'There is still something to learn from this pair.'}`,
      );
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
