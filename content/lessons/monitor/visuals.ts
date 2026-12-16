/**
 * Visuals for the lesson "monitor" (Watching a run). All the numbers come from recipe.ts, which the unit test runs too.
 */
import { UI, h, pct, s, set, type Chart, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import {
  FAULT,
  FAULTS,
  GAP,
  PHASES,
  STORIES,
  best,
  clock,
  faultRun,
  faultStep,
  gapStep,
  gapPoints,
  gapRun,
  peak,
  type FaultName,
  type GapRun,
  type Phase,
  type Point,
} from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';
const f2 = (x: number): string => x.toFixed(2);

function lossChart(): Chart {
  const c = UI.chart({
    w: 320,
    h: 150,
    pl: 22,
    x: [0, GAP.steps],
    y: [0, 6],
    yt: [0, 2, 4, 6],
    xt: [0, 100, 200],
    xl: 'nudges',
    label: 'Loss against nudges',
  });
  // top left, where neither line goes: the right-hand end is taken by the names of the lines
  c.el.appendChild(s('text', { x: c.sx(30), y: 14 }, 'loss'));
  return c;
}

/** Draw the seen line, and the unseen one if asked, each named at its right-hand end. */
function drawLines(c: Chart, points: readonly Point[], unseen: boolean): void {
  c.clear();
  if (points.length < 2) return;
  const last = points[points.length - 1];
  c.line(
    points.map((p) => [p.at, p.seen] as const),
    'seen',
  );
  if (!unseen) return;
  c.line(
    points.map((p) => [p.at, p.unseen] as const),
    'unseen',
  );
  // the higher line is named above itself, the lower one below
  c.text(last.at, last.unseen, 'unseen', 'svgt up', 'end');
  c.text(last.at, last.seen, 'seen', last.unseen - last.seen < 0.5 ? 'svgt under' : 'svgt down', 'end');
}

const NAMES: Record<FaultName, string> = {
  healthy: 'Nothing: it is healthy',
  tooBig: 'The step is too big',
  noLimit: 'Nothing limits the slope',
};

function reading(name: FaultName): string {
  const r = faultRun(name);
  if (name === 'healthy')
    return `Healthy. The loss falls and flattens near ${b(r.loss[r.loss.length - 1].toFixed(1))}, and the slope size never passes ${b(peak(r.norm).value.toFixed(1))}.`;
  if (name === 'tooBig') {
    const loss = peak(r.loss, 20);
    return `The step is too big. The loss falls, then jumps to ${b(Math.round(loss.value))} near nudge ${b(Math.round(loss.at / 10) * 10)}: a ${b('spike')}. Around then, the slope size leapt to ${b(UI.num(peak(r.norm).value))}.`;
  }
  return `Nothing limits the slope, and this run uses the plain rule with a big step. After ${b(r.brokeAfter ?? 0)} nudges the loss is no longer a number: an ${b('explosion')}.`;
}

function faultCharts(name: FaultName): [Chart, Chart] {
  const r = faultRun(name);
  const broke = r.brokeAfter != null;
  const xmax = broke ? 10 : FAULT.steps;
  const base = { w: 160, h: 118, pb: 20, x: [0, xmax], xt: [0], xl: xmax + ' nudges' } as const;
  const loss = UI.chart({ ...base, pl: 20, y: [0, 30], yt: [0, 10, 20, 30], label: 'Loss at each nudge' });
  // the slope size is drawn on a scale where each step up is times ten (or far more, for a run that explodes)
  const top = broke ? 130 : Math.max(3, Math.ceil(Math.log10(peak(r.norm).value)));
  const zeros = broke ? [0, 60, 120] : [-1, 1, top];
  const tick: Record<number, string> = broke ? { 0: '1', 60: '10⁶⁰', 120: '10¹²⁰' } : { [-1]: '0.1', 1: '10', [top]: UI.num(10 ** top) };
  const norm = UI.chart({
    ...base,
    pl: top > 3 && !broke ? 48 : 42,
    y: [zeros[0], top],
    yt: zeros,
    yf: (t) => tick[t],
    label: 'Slope size at each nudge',
  });
  loss.line(r.loss.map((v, i) => [i + 1, v] as const));
  norm.line(r.norm.map((v, i) => [i + 1, Math.log10(v)] as const));
  if (broke) {
    loss.dot(r.loss.length, r.loss[r.loss.length - 1], 3.5);
    loss.text(xmax, 15, 'then not', 'svgt', 'end');
    loss.text(xmax, 9.5, 'a number', 'svgt', 'end');
  }
  return [loss, norm];
}

export default defineVisuals({
  /* Train on a few stories and watch the loss, then ask for the loss on the stories it was not shown. */
  'mon-gap': (host) => {
    const f = UI.fig(host, { do: 'Train on a few stories, then show the unseen ones', tag: 'real' });
    let n: number = STORIES[0];
    let run: GapRun | null = null;
    let loop: Loop | null = null;
    let done = false;
    let shown = false;
    const c = lossChart();
    const bracket = s('path', {
      class: 'mon-gap-bracket depth-full',
      fill: 'none',
      stroke: 'var(--ink)',
      'stroke-width': 1.5,
    });
    const key = h('div.mon-legend');
    const summary = h('b.scientist-value', { cls: 'depth-closer' });
    const gapKey = h('b.scientist-value', { cls: 'depth-full' });

    const draw = (): void => {
      const points = run?.points ?? [];
      drawLines(c, points, shown);
      summary.textContent = `Training set · ${n} stories`;
      gapKey.textContent = shown ? `Final loss gap · ${f2(points.at(-1)!.unseen - points.at(-1)!.seen)}` : 'Held-out results pending';
      set(key, h('span.seen-key', 'Training stories'), h('span.unseen-key', shown ? 'Held-out stories' : 'Held-out · hidden'));
      go.disabled = !!run && !done;
      go.textContent = !run ? 'Train' : done ? 'Train again' : 'Training…';
      show.hidden = !done || shown;
      if (!done) {
        f.say({
          idea: run ? 'The training line grows as the model learns.' : 'Train to draw the first line.',
          closer: `The training set contains ${n} stories. Held-out results stay hidden until you reveal them.`,
          full: `The chart records loss every ${GAP.every} nudges, through nudge ${GAP.steps}.`,
        });
        return;
      }
      const first = points[0];
      const last = points[points.length - 1];
      const low = best(points);
      if (shown) {
        const x = c.sx(last.at) - 7;
        const y1 = c.sy(last.seen),
          y2 = c.sy(last.unseen);
        bracket.setAttribute('d', `M${x - 4} ${y1} H${x} V${y2} H${x - 4}`);
        c.g.appendChild(bracket);
        const lowDot = c.dot(low.at, low.unseen, 4);
        lowDot.classList.add('depth-closer');
      }
      f.say({
        idea: shown
          ? 'The second line measures stories held aside during training.'
          : 'The training loss fell. Reveal unseen stories to check whether learning carries over.',
        closer: shown ? `Lowest unseen loss: ${f2(low.unseen)} at nudge ${low.at}.` : `Seen loss: ${f2(first.seen)} → ${f2(last.seen)}.`,
        full: shown
          ? `Final gap: ${f2(last.unseen)} unseen − ${f2(last.seen)} seen = ${f2(last.unseen - last.seen)} loss units.`
          : `At nudge ${last.at}, the recorded loss on ${n} training stories is ${f2(last.seen)}.`,
      });
    };

    const reset = (): void => {
      loop?.stop();
      loop = null;
      run = null;
      done = shown = false;
      draw();
    };

    const go = UI.btn(
      'Train',
      () => {
        const r = (run = gapRun(n));
        done = shown = false;
        const work = (k: number): boolean => {
          done = r.step(k);
          draw();
          return !done;
        };
        if (!UI.motion()) {
          work(GAP.steps);
          return;
        }
        loop = UI.loop(host, () => work(20));
        loop.stopped = reset;
      },
      'go',
    );
    const show = UI.btn(
      'Show unseen stories',
      () => {
        shown = true;
        draw();
        UI.trace(bracket);
      },
      'ghost',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        h(
          'div.row',
          h('span.lab', 'Stories to learn from'),
          UI.chips<number>(
            STORIES,
            n,
            (v) => {
              n = v;
              reset();
            },
            { label: 'Stories to learn from' },
          ),
        ),
        h('div.row', go, show),
      ),
    ]);
    UI.add(f.side, [key, c.el, summary, gapKey]);
    reset();
  },

  /* Three runs with their names hidden. The reader reads the two lines and picks a diagnosis first. */
  'mon-read': (host) => {
    const f = UI.fig(host, { do: 'Read the chart, then say what went wrong', tag: 'real' });
    let at = 0;
    const picked: (FaultName | null)[] = FAULTS.map(() => null);
    const charts = h('div.charts');
    let shownCharts: [Chart, Chart] | null = null;
    const axisKey = h('b.scientist-value', { cls: 'depth-closer' }, 'Shared nudge axis');
    const diagnosisKey = h('b.scientist-value', { cls: 'depth-full' }, 'Log slope scale');
    const options = Object.keys(NAMES) as FaultName[];
    const buttons = options.map((o) =>
      h(
        'button.ans',
        {
          type: 'button',
          onclick: () => {
            picked[at] = o;
            answer();
          },
        },
        h('span', NAMES[o]),
        h('i'),
      ),
    );

    const answer = (): void => {
      const truth = FAULTS[at];
      const mine = picked[at];
      buttons.forEach((el, i) => {
        const o = options[i];
        el.classList.toggle('on', mine === o);
        el.classList.toggle('right', !!mine && o === truth);
        el.setAttribute('aria-pressed', String(mine === o));
        el.lastElementChild!.textContent = !mine ? '' : o === truth ? '✓ right' : o === mine ? '✗ no' : '';
      });
      if (!mine)
        return f.say({
          idea: `Run ${'ABC'[at]}. Pick a diagnosis when you’ve read both lines.`,
          closer: 'Read loss and slope at the same nudge.',
          full: 'The slope axis is logarithmic. Its labels give the original slope sizes.',
        });
      const r = faultRun(truth);
      const slope = peak(r.norm);
      diagnosisKey.textContent = `Peak slope · ${slope.value.toExponential(2)}`;
      const event = r.brokeAfter ? r.loss.length : truth === 'tooBig' ? peak(r.loss, 20).at : slope.at;
      if (shownCharts) {
        for (const c of shownCharts) {
          const guide = s('line', {
            class: 'mon-guide depth-closer',
            x1: c.sx(event),
            x2: c.sx(event),
            y1: 12,
            y2: c.H - c.pb,
            stroke: 'var(--deep)',
            'stroke-dasharray': '3 3',
          });
          c.g.querySelector('.mon-guide')?.remove();
          c.g.appendChild(guide);
          UI.trace(guide);
        }
      }
      f.say({
        idea: (mine === truth ? 'Correct. ' : 'Try again. ') + reading(truth),
        closer:
          truth === 'tooBig'
            ? `The slope spike is evidence of instability. Check the loss around nudge ${event}.`
            : `The guide marks nudge ${event}, ${r.brokeAfter ? 'the last finite loss' : 'the slope peak'}.`,
        full: `Peak finite slope: ${slope.value.toExponential(2)} at nudge ${slope.at}. ${r.brokeAfter ? 'Loss becomes nonfinite after ' + r.brokeAfter + '.' : 'Loss stayed finite.'}`,
      });
    };

    // a run is 300 nudges: trained a slice per frame, and only when its chip is first tapped
    let job: Loop | null = null;
    const draw = (): void => {
      const name = FAULTS[at];
      job?.stop();
      buttons.forEach((el) => (el.disabled = true));
      set(charts, h('p.note', 'Training this run on your device…'));
      f.say(`Run ${'ABC'[at]} is training…`);
      job = UI.work(
        host,
        () => faultStep(name),
        () => {
          shownCharts = faultCharts(name);
          const [loss, norm] = shownCharts;
          set(charts, h('div', h('b', 'Loss'), loss.el), h('div', h('b', 'Slope (log scale)'), norm.el));
          buttons.forEach((el) => (el.disabled = false));
          answer();
        },
      );
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<number>(
          FAULTS.map((_, i) => [i, 'Run ' + 'ABC'[i]] as const),
          at,
          (v) => {
            at = v;
            picked[at] = null;
            draw();
          },
          { label: 'Run' },
        ),
        h('div.answers', { role: 'group', 'aria-label': 'What went wrong?' }, buttons),
      ),
    ]);
    UI.add(f.side, [charts, axisKey, diagnosisKey]);
    draw();
  },

  /* A stopwatch around the three parts of a nudge, on the reader's own device. */
  'mon-clock': (host) => {
    const f = UI.fig(host, { do: 'Time 50 nudges on this device', tag: 'Measured here' });
    const TOTAL = 50;
    const names: Record<Phase, string> = {
      forward: 'guessing (forward)',
      backward: 'finding the slopes (backward)',
      update: 'nudging the numbers',
    };
    const inWords: Record<Phase, string> = { forward: 'guessing', backward: 'finding the slopes', update: 'nudging the numbers' };
    const strip = h(
      'div.mon-phases',
      PHASES.map((p, i) => h('i', { 'aria-label': names[p] }, String(i + 1))),
    );
    const key = h('div.mon-time-key');
    const shareKey = h('b.scientist-value', { cls: 'depth-full' });
    const completion = h('progress', { value: 0, max: TOTAL, 'aria-label': 'Nudges timed' });
    const draw = (c: ReturnType<typeof clock> | null): void => {
      const total = c ? PHASES.reduce((a, p) => a + c.ms[p], 0) : 0;
      completion.value = c?.nudges ?? 0;
      PHASES.forEach((p, i) => {
        (strip.children[i] as HTMLElement).style.flexBasis = (total ? (c!.ms[p] / total) * 100 : 100 / 3) + '%';
      });
      const ms = (v: number): string => (v === 0 ? '0' : v < 1 ? '<1' : UI.num(v));
      set(
        key,
        PHASES.map((p, i) => h('span', `${i + 1} · ${names[p]}`, c ? h('b', { cls: 'depth-closer' }, ' · ' + ms(c.ms[p]) + ' ms') : null)),
      );
      shareKey.textContent = c && total ? PHASES.map((p) => pct(c.ms[p] / total)).join(' / ') : '';
      if (!c) return f.say('A training nudge runs these three phases in order.');
      if (c.nudges < TOTAL) return f.say(`Timing: ${c.nudges} of ${TOTAL} nudges.`);
      if (!total) return f.say('All measured durations were zero at this timer’s resolution.');
      const slow = PHASES.reduce((a, p) => (c.ms[p] > c.ms[a] ? p : a));
      f.say({
        idea: `Slowest phase on this device: ${inWords[slow]}.`,
        closer: `${ms(total)} ms measured across ${TOTAL} nudges.`,
        full: `${c.ms[slow].toFixed(2)} ms ÷ ${total.toFixed(2)} ms = ${pct(c.ms[slow] / total)} of measured time.`,
      });
    };

    const go = UI.btn(
      'Time 50 nudges',
      () => {
        const c = clock();
        go.disabled = true;
        go.textContent = 'Timing…';
        const work = (n: number): boolean => {
          c.step(n);
          draw(c);
          if (c.nudges < TOTAL) return true;
          go.disabled = false;
          go.textContent = 'Time them again';
          return false;
        };
        if (!UI.motion()) {
          work(TOTAL);
          return;
        }
        const loop = UI.loop(host, () => work(5));
        loop.stopped = () => {
          go.disabled = false;
          go.textContent = 'Time 50 nudges';
          draw(null);
        };
      },
      'go',
    );

    UI.add(f.body, [h('div.stack', h('div.row', go), completion)]);
    UI.add(f.side, [strip, key, shareKey]);
    draw(null);
  },

  /* Early stopping: choose the nudge to keep, on the 16-story run. */
  'mon-stop': (host) => {
    const f = UI.fig(host, { do: 'Drag to the nudge where you would stop', tag: 'real' });
    f.say(`A new model is learning from ${STORIES[0]} stories…`);
    UI.work(
      host,
      () => gapStep(STORIES[0]),
      () => {
        const points = gapPoints(STORIES[0]);
        const low = best(points);
        const c = lossChart();
        const marker = s('line', { class: 'stop', y1: 10, y2: c.H - c.pb, stroke: 'var(--ink)', 'stroke-width': 1.5 });
        c.el.appendChild(marker);
        drawLines(c, points, true);
        const st = h('div.stat');
        const delta = h('b.scientist-value', { cls: 'depth-full' });

        const draw = (at: number, moved: boolean): void => {
          const p = points[at / GAP.every];
          delta.textContent = `Above minimum · ${f2(p.unseen - low.unseen)}`;
          marker.setAttribute('x1', c.sx(at).toFixed(1));
          marker.setAttribute('x2', c.sx(at).toFixed(1));
          set(
            st,
            h('div', h('b', f2(p.seen)), h('span', 'seen')),
            h('div', h('b', f2(p.unseen)), h('span', 'unseen')),
            h('div', { cls: 'depth-closer' }, h('b', f2(p.unseen - p.seen)), h('span', 'gap')),
          );
          c.g.querySelectorAll('.mon-bookmark').forEach((el) => el.remove());
          const seen = c.dot(at, p.seen, 4);
          const unseen = c.dot(at, p.unseen, 4);
          seen.classList.add('mon-bookmark');
          unseen.classList.add('mon-bookmark');
          if (moved) {
            const bestMark = c.dot(low.at, low.unseen, 6);
            bestMark.classList.add('depth-closer');
            bestMark.classList.add('mon-bookmark');
            bestMark.style.fill = 'none';
          }
          f.say({
            idea: `Stop at nudge ${at}. Unseen loss here is ${f2(p.unseen)}.`,
            closer: `Best measured unseen loss: ${f2(low.unseen)} at nudge ${low.at}.`,
            full: `Selected − minimum = ${f2(p.unseen)} − ${f2(low.unseen)} = ${f2(p.unseen - low.unseen)} held-out loss units.`,
          });
        };

        const sl = UI.slider({
          label: 'Stop after',
          min: 0,
          max: GAP.steps,
          step: GAP.every,
          value: GAP.steps / 2,
          on: (v) => draw(v, true),
        });
        UI.add(f.body, [
          h(
            'div.stack',
            sl.el,
            UI.btn(
              'Jump to best',
              () => {
                sl.set(low.at);
                draw(low.at, true);
              },
              'ghost sm',
            ),
            st,
          ),
        ]);
        UI.add(f.side, [c.el, delta]);
        draw(GAP.steps / 2, false);
      },
    );
  },
});
