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

    const draw = (): void => {
      const points = run?.points ?? [];
      drawLines(c, points, shown);
      go.disabled = !!run && !done;
      go.textContent = !run ? 'Train' : done ? 'Train again' : 'Training…';
      show.hidden = !done || shown;
      if (!done) {
        f.say(run ? `Learning from ${n} stories…` : `A new model, and ${b(n)} sentences to learn from. Press Train and watch its loss.`);
        return;
      }
      const first = points[0];
      const last = points[points.length - 1];
      const low = best(points);
      f.say(
        !shown
          ? `The loss on its ${n} stories fell from ${b(f2(first.seen))} to ${b(f2(last.seen))}. Is this a good model? Decide, then show the stories it has not seen.`
          : last.unseen > first.unseen
            ? `On unseen stories the loss fell at first, to ${b(f2(low.unseen))}. Then it climbed to ${b(f2(last.unseen))}, worse than before it learned anything. It memorised ${n} sentences: ${b('overfitting')}.`
            : last.unseen - last.seen > 0.2
              ? `With ${n} stories the unseen loss comes down to ${b(f2(low.unseen))}, then creeps back up to ${b(f2(last.unseen))}. Less memorising, but not none. The gap is ${b(f2(last.unseen - last.seen))}.`
              : `With ${n} stories the two lines run together: ${b(f2(last.seen))} seen, ${b(f2(last.unseen))} unseen. What it learned carries over.`,
      );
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
    f.side.appendChild(c.el);
    reset();
  },

  /* Three runs with their names hidden. The reader reads the two lines and picks a diagnosis first. */
  'mon-read': (host) => {
    const f = UI.fig(host, { do: 'Read the chart, then say what went wrong', tag: 'real' });
    let at = 0;
    const picked: (FaultName | null)[] = FAULTS.map(() => null);
    const charts = h('div.charts');
    const options = Object.keys(NAMES) as FaultName[];
    const buttons = options.map((o) =>
      h(
        'button.ans',
        {
          type: 'button',
          onclick: () => {
            picked[at] ??= o;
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
      f.say(
        mine
          ? (mine === truth ? '' : 'Not quite. ') + reading(truth)
          : `Run ${'ABC'[at]}, with its name hidden. Read both lines, then pick.`,
      );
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
          const [loss, norm] = faultCharts(name);
          set(charts, h('div', h('b', 'Loss'), loss.el), h('div', h('b', 'Slope size'), norm.el));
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
            draw();
          },
          { label: 'Run' },
        ),
        h('div.answers', { role: 'group', 'aria-label': 'What went wrong?' }, buttons),
      ),
    ]);
    f.side.appendChild(charts);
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
    const rows = PHASES.map((p) => h('div.phase', h('span.n', names[p]), h('span.v'), h('span.tr', h('i'))));
    const st = h('div.stat');

    const draw = (c: ReturnType<typeof clock> | null): void => {
      const total = c ? PHASES.reduce((a, p) => a + c.ms[p], 0) : 0;
      PHASES.forEach((p, i) => {
        const ms = c?.ms[p] ?? 0;
        const share = total ? ms / total : 0;
        rows[i].children[1].textContent = !c ? '' : `${ms < 1 ? '<1' : UI.num(ms)} ms · ${pct(share)}`;
        (rows[i].lastElementChild!.firstElementChild as HTMLElement).style.width = (share * 100).toFixed(1) + '%';
      });
      set(
        st,
        h('div', h('b', c?.nudges ?? 0), h('span', 'nudges timed')),
        h('div', h('b', c && total ? UI.num((c.nudges * 1000) / total) : '–'), h('span', 'nudges a second')),
      );
      if (!c || !total) {
        f.say('Nothing measured yet. The numbers will be your device’s, not ours.');
      } else if (c.nudges < TOTAL) {
        f.say(`Timing: ${c.nudges} of ${TOTAL} nudges.`);
      } else {
        const slow = PHASES.reduce((a, p) => (c.ms[p] > c.ms[a] ? p : a));
        f.say(
          `${b(UI.num(total) + ' ms')} for ${TOTAL} nudges. ${b(pct(c.ms[slow] / total))} of it went into ${inWords[slow]}. If this run took a week, that is the part worth making faster.`,
        );
      }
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

    UI.add(f.body, [h('div.stack', h('div.row', go), st)]);
    f.side.appendChild(h('div.phases', rows));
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

        const draw = (at: number, moved: boolean): void => {
          const p = points[at / GAP.every];
          marker.setAttribute('x1', c.sx(at).toFixed(1));
          marker.setAttribute('x2', c.sx(at).toFixed(1));
          set(
            st,
            h('div', h('b', f2(p.seen)), h('span', 'seen')),
            h('div', h('b', f2(p.unseen)), h('span', 'unseen')),
            h('div', h('b', f2(p.unseen - p.seen)), h('span', 'gap')),
          );
          f.say(
            !moved
              ? `This model learned from ${STORIES[0]} stories for ${GAP.steps} nudges. You may keep the copy from any point on the way. Which one?`
              : at === low.at
                ? `Nudge ${b(at)}: unseen ${b(f2(p.unseen))}, the lowest we measured in this run. This is the copy to keep.`
                : at < low.at
                  ? `Nudge ${b(at)}: nothing learned yet. The lowest unseen loss in this run is ${b(f2(low.unseen))}, at nudge ${b(low.at)}.`
                  : `Stopping at nudge ${b(at)}: unseen ${b(f2(p.unseen))}. The lowest we measured was ${b(f2(low.unseen))}, at nudge ${b(low.at)}. Every later check was worse where it counts.`,
          );
        };

        const sl = UI.slider({
          label: 'Stop after',
          min: 0,
          max: GAP.steps,
          step: GAP.every,
          value: GAP.steps / 2,
          on: (v) => draw(v, true),
        });
        UI.add(f.body, [h('div.stack', sl.el, st)]);
        f.side.appendChild(c.el);
        draw(GAP.steps / 2, false);
      },
    );
  },
});
