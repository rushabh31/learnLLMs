import { h, s, set, UI } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { story, type Beat } from '@/visuals/story';
import { averages, every, filled, guard, inWords, nudges, race, rate, start, trace, verdict } from './model';
import './figures.css';

const fmt = (value: number): string => (Number.isInteger(value) ? String(value) : String(Number(value.toFixed(8))));
const near = (value: number): string => String(Number(value.toFixed(4)));
const text = (s: string) => h('span.adam-piece', s);
const tray = (...items: (string | HTMLElement)[]) => h('div.adam-tray', ...items.map((a) => (typeof a === 'string' ? text(a) : a)));
const square = (side: number) =>
  h('span.adam-square', { 'aria-label': `${side} by ${side} square` }, ...Array.from({ length: side ** 2 }, () => h('i')));
const caption = (s: string) => h('small.adam-caption', s);
const detail = (s: string) => h('div.depth-full.adam-notation', s);
const numeric = (s: string) => h('div.depth-closer.adam-working', s);

function guide(count: number, render: (step: number) => void, host: HTMLElement) {
  let step = 0;
  let player: ReturnType<typeof UI.loop> | undefined;
  const stop = (): void => {
    player?.stop();
    player = undefined;
    play.textContent = 'Play';
  };
  const play = UI.btn(
    'Play',
    () => {
      if (player?.on || step === count - 1) {
        stop();
        return;
      }
      play.textContent = 'Pause';
      let last = performance.now();
      player = UI.loop(host, () => {
        const now = performance.now();
        if (now - last < 1400) return;
        last = now;
        step++;
        draw();
        if (step === count - 1) stop();
      });
      player.stopped = stop;
    },
    'sm ghost',
  );
  const counter = h('strong');
  const draw = (): void => {
    counter.textContent = `Step ${step + 1} of ${count}`;
    const focused = document.activeElement;
    back.disabled = step === 0;
    next.disabled = play.disabled = step === count - 1;
    if (back.disabled && focused === back) next.focus();
    if (next.disabled && focused === next) restart.focus();
    render(step);
  };
  const back = UI.btn(
    'Back',
    () => {
      stop();
      step--;
      draw();
    },
    'sm ghost',
  );
  const next = UI.btn(
    'Next',
    () => {
      stop();
      step++;
      draw();
    },
    'sm go',
  );
  const restart = UI.btn(
    'Restart',
    () => {
      stop();
      step = 0;
      draw();
    },
    'sm ghost',
  );
  return {
    el: h('div.adam-guide', counter, tray(back, next, play, restart)),
    reset: () => {
      stop();
      step = 0;
      draw();
    },
  };
}

function strip(value: number, label: string, kind = 'held'): HTMLElement {
  const segment = h('span', { cls: `adam-strip-${kind}` }, label);
  segment.style.flexBasis = `${value * 100}%`;
  return segment;
}

const band = (...parts: HTMLElement[]) => h('div.adam-band', ...parts);
const halves = (left: string, right: string) => band(strip(0.5, left), strip(0.5, right, 'fresh'));
const take = (share: number, label: string) => band(strip(share, label, 'fresh'));

type Frame = [title: string, mark: HTMLElement, working: string, notation: string, say: string];
function learningStep(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Change the slope and predict which way the bead will go' });
  const stage = h('div.adam-stage');
  let slope = 2;
  let position = start;
  let signedLength = 0;
  let motion: ReturnType<typeof UI.tween> | undefined;
  const dot = h('span.adam-dot');
  const tangent = h('i.adam-tangent');
  const reading = h('b');
  const shaft = h('i.adam-slope-arrow');
  const squareTrack = h('span.adam-square-track');
  const arrowTrack = h('span.adam-arrow-track', shaft);
  const axis = h(
    'div',
    h('div.adam-number-line.adam-motion-line', h('span.adam-rail'), h('i.adam-start-ring'), tangent, dot),
    h('div.adam-axis', '← 4.85', reading, '5.15 →'),
    h('div.adam-track-split', arrowTrack, squareTrack),
  );
  const memoryTrack = (name: string) => {
    const reading = h('span.depth-closer.adam-memory-value');
    const old = h('i.adam-memory-old');
    const fresh = h('i.adam-memory-fresh');
    const tray = h('div.adam-memory-band', old, fresh);
    return { el: h('div', caption(name), tray, reading), old, fresh, reading, width: 0, left: 50, rise: 0 };
  };
  const signedTrack = memoryTrack('Signed clues');
  const squaredTrack = memoryTrack('Square clues');
  const strips = h('div.adam-pair.adam-memory', signedTrack.el, squaredTrack.el);
  const tour = guide(
    13,
    (step) => {
      const x = trace([slope])[0];
      const arrow = slope > 0 ? '→' : slope < 0 ? '←' : '•';
      const sign = slope > 0 ? '+' : '';
      const frames: Frame[] = [
        [
          'Read the slope',
          caption(`Slope ${arrow} ${sign}${slope}`),
          'Both tracks start at zero.',
          'θ₀ is the start position. g₁ is the first slope (gradient).',
          'A positive slope means the cost rises to the right. Which way would you go to lower it?',
        ],
        [
          'Build a square',
          tray(`Side ${Math.abs(slope)}`, square(Math.abs(slope)), `${x.squared} cells`),
          `${Math.abs(slope)} × ${Math.abs(slope)} = ${x.squared}`,
          'g₁² is the square of the first slope.',
          'The square uses the length of the arrow. Reversing it leaves the square unchanged.',
        ],
        [
          'Keep half the old tracks',
          h('div', caption('Signed and square tracks'), halves('Keep 0', 'Free half')),
          'Half of each old zero stays zero.',
          'β₁ and β₂ are the old shares. Here both equal 0.5.',
          'There is no slope in the old half yet.',
        ],
        [
          'Take half the new clue',
          h(
            'div',
            caption(`Signed clue ${slope}`),
            take(0.5, fmt(x.signed)),
            caption(`Square clue ${x.squared}`),
            take(0.5, fmt(x.squares)),
          ),
          `Half of ${slope} is ${fmt(x.signed)}. Half of ${x.squared} is ${x.squares}.`,
          'New shares: 1 − β₁ and 1 − β₂.',
          'The fresh clue fills half of each track.',
        ],
        [
          'Join the two halves',
          h(
            'div',
            caption('Signed track'),
            halves('0 old', `${fmt(x.signed)} new`),
            caption('Square track'),
            halves('0 old', `${x.squares} new`),
          ),
          `Signed total ${fmt(x.signed)}. Squared total ${x.squares}.`,
          'm₁ = β₁m₀ + (1 − β₁)g₁. v₁ = β₂v₀ + (1 − β₂)g₁².',
          'The two halves now make one tray.',
        ],
        [
          'Find the filled share',
          halves('Empty half', 'Filled half'),
          '1 whole − 0.5 empty = 0.5 filled',
          'Filled shares: 1 − β₁ and 1 − β₂.',
          'Half of each track still carries its empty starting value.',
        ],
        [
          'Scale the signed half to a whole',
          h('div', take(0.5, fmt(x.signed)), take(1, `${x.direction} per tray`)),
          `${fmt(x.signed)} ÷ 0.5 = ${x.direction}`,
          'm̂₁ = m₁ / (1 − β₁), the corrected first moment.',
          'The signed track would read this much if the observation filled the whole tray.',
        ],
        [
          'Scale the squared half to a whole',
          h('div', take(0.5, fmt(x.squares)), take(1, `${x.sizeSquared} per tray`)),
          `${x.squares} ÷ 0.5 = ${x.sizeSquared}`,
          'v̂₁ = v₁ / (1 − β₂), the corrected square track.',
          'Use the same empty-start correction on the square track.',
        ],
        [
          'Measure the square’s side',
          tray(square(x.side), `Side ${x.side}`),
          `A square with ${x.sizeSquared} cells has side ${x.side}.`,
          '√v̂₁ is the slope size after taking the square root.',
          'Measuring the side brings the square track back into slope units.',
        ],
        [
          'Add the tiny guard',
          tray(`${x.side} side`, `+ ${guard.toFixed(8)} guard`),
          `${x.side} + ${guard.toFixed(8)} = ${fmt(x.denominator)}`,
          'ε is the guard. The denominator is √v̂₁ + ε.',
          'Add the guard after measuring the side. It keeps the divisor above zero.',
        ],
        [
          'Divide by the guarded size',
          tray(`${x.direction} signed`, `÷ ${fmt(x.denominator)} size`, `≈ ${near(x.ratio)}`),
          `${x.direction} ÷ ${fmt(x.denominator)} ≈ ${near(x.ratio)}`,
          'm̂₁ / (√v̂₁ + ε) is the signed amount in units of slope size.',
          'A clue as large as the measured size gives about one unit, with its original sign.',
        ],
        [
          'Take a tenth of the amount',
          tray(`From ≈ ${near(x.ratio)}`, `One tenth ≈ ${near(x.amount)}`),
          `${rate} × ${fmt(x.ratio)} ≈ ${near(x.amount)}`,
          'α is the learning rate, which scales the move.',
          'The teaching rate is one tenth of a parameter unit for each unit of the signed ratio.',
        ],
        [
          'Move opposite to the signed amount',
          caption(`Move ${near(Math.abs(x.amount))} units`),
          `${start} − (${near(x.amount)}) ≈ ${near(x.position)}`,
          'θ₁ = θ₀ − α × m̂₁ / (√v̂₁ + ε). θ₁ is the new bead position.',
          slope === 0 ? 'The bead stays at 5.' : `The bead moves ${slope > 0 ? 'left' : 'right'} to about ${near(x.position)}.`,
        ],
      ];
      const [title, mark, working, notation, say] = frames[step];
      motion?.stop();
      const destination = step === 12 ? x.position : start;
      const length = step < 10 ? slope * 15 : x.ratio * (step === 10 ? 15 : 8);
      const from = position;
      const oldLength = signedLength;
      reading.textContent = `Bead ${near(destination)}`;
      tangent.style.transform = `translate(-50%, -50%) rotate(${-slope * 14}deg)`;
      arrowTrack.dataset.sign = slope < 0 ? 'left' : 'right';
      shaft.textContent = slope === 0 ? '•' : arrow;
      set(
        squareTrack,
        step === 0 ? null : step < 8 ? square(Math.abs(slope)) : h('i.adam-square-side', { style: { width: `${x.side * 12}px` } }),
        step === 0 ? null : caption(step < 8 ? `Area ${x.squared}` : `Side ${x.side}`),
      );
      strips.hidden = step < 2 || step > 7;
      const lanes = [
        [signedTrack, x.signed, x.direction, 6, arrow],
        [squaredTrack, x.squares, x.sizeSquared, 7, slope === 0 ? '•' : '▪'],
      ] as const;
      const changes = lanes.map(([lane, raw, corrected, expandAt, symbol]) => {
        const scaled = step >= expandAt;
        lane.old.hidden = step >= 5;
        lane.old.textContent = step === 2 ? 'Keep' : 'Old';
        lane.fresh.hidden = step < 3;
        lane.fresh.textContent = symbol;
        lane.reading.textContent = step === 2 ? 'Old: 0' : fmt(scaled ? corrected : raw);
        return {
          lane,
          from: [lane.width, lane.left, lane.rise],
          to: [step < 3 ? 0 : scaled ? 100 : 50, scaled ? 0 : 50, step === 3 ? -4 : 0],
        };
      });
      strips.dataset.stage = String(step);
      motion = UI.tween(host, 400, (t) => {
        position = from + (destination - from) * t;
        signedLength = oldLength + (length - oldLength) * t;
        dot.style.left = `${50 + (position - start) * 300}%`;
        shaft.style.width = `${Math.abs(signedLength)}%`;
        for (const { lane, from, to } of changes) {
          [lane.width, lane.left, lane.rise] = from.map((v, i) => v + (to[i] - v) * t);
          lane.fresh.style.width = `${lane.width}%`;
          lane.fresh.style.left = `${lane.left}%`;
          lane.fresh.style.translate = `0 ${lane.rise}px`;
        }
      });
      set(
        stage,
        h('strong', title),
        step >= 9 && step <= 11 ? mark : null,
        numeric(working),
        detail(
          step === 12 ? `θ₁ = ${start} − ${rate} × ${x.direction} ÷ (${x.side} + ${guard.toFixed(8)}) ≈ ${near(x.position)}` : notation,
        ),
      );

      const closer = [
        'Each track starts empty.',
        'Both signs give the same area.',
        'The old half carries zeros.',
        'Each fresh value contributes half.',
        'Keep the sign on the first track.',
        'Only the fresh half contains an observation.',
        'Count two halves for one whole tray.',
        'The square track also fills only half a tray.',
        'The side and signed clue use the same units.',
        'The tiny guard makes the size positive.',
        'The clue and size are in the same units.',
        'The rate sets the scale in bead units.',
        say,
      ][step];
      const full = [
        'The subscript tells you which tick.',
        'A square has no negative cells.',
        'The two retention shares can differ.',
        'Each new share is what remains after retention.',
        'Add the old and new shares.',
        'Use the filled fraction as the divisor.',
        'The hat marks an empty-start correction.',
        'The hat marks the corrected square average.',
        'Take the root before adding the guard.',
        'The guard also covers a slope of zero.',
        'The ratio has no slope units left.',
        'The learning rate turns the ratio into parameter units.',
        say,
      ][step];
      f.say({ idea: say, closer, full });
    },
    host,
  );
  f.body.append(
    UI.chips(
      [2, -2, 0],
      slope,
      (v) => {
        slope = v;
        tour.reset();
      },
      { label: 'Slope' },
    ),
    tour.el,
  );
  f.side.append(axis, strips, stage);
  tour.reset();
}

/* ---------- the idea: how Adam chooses a step ---------- */

/** A block arrow from x along y. A negative length points left. */
function arrowPath(x: number, len: number, y: number, thick: number, head: number): string {
  const long = Math.abs(len);
  const dir = len < 0 ? -1 : 1;
  const point = Math.min(head, long);
  const neck = x + dir * (long - point);
  const wide = Math.min(head * 0.95, thick / 2 + point * 0.7);
  return `M${x} ${y - thick / 2}H${neck}V${y - wide}L${x + len} ${y}L${neck} ${y + wide}V${y + thick / 2}H${x}Z`;
}
const blockArrow = (cls: string, x: number, len: number, y: number, thick: number, head: number): SVGElement =>
  s('path', { class: cls, d: arrowPath(x, len, y, thick, head) });
const note = (x: number, y: number, copy: string, cls = ''): SVGElement => s('text', { x, y, class: cls }, copy);

const cases = [
  [1, 1, 1, 1],
  [1, -1, 1, -1],
  [3, 3, 3, 3],
];

function beat(title: string, idea: string, slopes: readonly number[][]): Beat {
  const ratios = slopes.map((x) => averages(x).step.toFixed(2).replace('-', '−')).join(' and ');
  return {
    title,
    say: {
      idea,
      closer: `${idea} <small>First average: m. Second average: v.</small>`,
      full: `${idea} <small>m̂ ÷ √v̂ = ${ratios}</small>`,
    },
  };
}

function agree(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Adam’s rule, invented slopes', do: 'Step through four cases' });
  story(f, {
    label: 'How Adam sets the size of a step',
    beats: [
      beat('Slopes that agree', 'All four say the same thing. The two averages match, so the number takes a full step.', [cases[0]]),
      beat('Slopes that flip', 'They cancel. The first average is nearly nothing, so the step is tiny.', [cases[1]]),
      beat('Huge slopes, same step', 'Bigger slopes raise both averages alike. The step stays the same size.', [cases[2]]),
      beat('Each number on its own', 'Every number in the model gets its own step, set from its own recent slopes.', cases.slice(0, 2)),
    ],
    draw(stage, i, from) {
      const svg = s('svg', { viewBox: '0 0 330 252', class: 'adam-draw' });
      const add = (...kids: SVGElement[]): void => svg.append(...kids);
      let frame: (t: number) => void;
      if (i < 3) {
        const [was, now] = [cases[i - 1] ?? cases[i], cases[i]];
        const [a, b] = [averages(was), averages(now)];
        const mid = 165;
        const full = b.step < 0 ? -140 : 140;
        const slopes = now.map(() => s('path', { class: 'adam-slope' }));
        const average = s('rect', { class: 'adam-meter', y: 93, height: 20, rx: 5 });
        const size = s('rect', { class: 'adam-meter', x: mid, y: 147, height: 20, rx: 5 });
        const step = s('path', { class: 'adam-move look' });
        add(
          note(4, 15, 'Recent slopes'),
          ...slopes,
          s('rect', { class: 'adam-trough', x: 4, y: 93, width: 322, height: 20, rx: 7 }),
          s('rect', { class: 'adam-trough', x: 4, y: 147, width: 322, height: 20, rx: 7 }),
          average,
          size,
          s('path', { class: 'adam-zero', d: `M${mid} 88V172M${mid} 205V252` }),
          note(4, 84, 'Average, with direction'),
          note(4, 138, 'Typical size'),
          note(4, 196, 'Step'),
          note(326, 196, inWords(b.step), 'end strong'),
          blockArrow('adam-full', mid, full, 229, 20, 26),
          step,
        );
        frame = (t) => {
          const mix = (p: number, q: number): number => p + (q - p) * t;
          slopes.forEach((el, k) => {
            const value = mix(was[k], now[k]);
            const len = Math.sign(value) * (16 + 18 * Math.abs(value));
            el.setAttribute('d', arrowPath(45 + 80 * k - len / 2, len, 46, 5 + Math.abs(value), 15));
          });
          const m = mix(a.average, b.average) * 50;
          average.setAttribute('x', String(mid + Math.min(m, m < 0 ? -5 : 0)));
          average.setAttribute('width', String(Math.max(5, Math.abs(m))));
          size.setAttribute('width', String(mix(a.size, b.size) * 50));
          step.setAttribute('d', arrowPath(mid, mix(a.step, b.step) * 140, 229, 20, 26));
        };
      } else {
        const sides = [cases[0], cases[1]].map((slopes, k) => {
          const x = 80 + 170 * k;
          const share = averages(slopes).step;
          const from = share < 0 ? x + 66 : x - 66;
          const words = inWords(share).split(' of ');
          add(
            note(x, 18, k ? 'Slopes flip' : 'Slopes agree', 'mid strong'),
            ...slopes.map((v, n) => blockArrow('adam-slope', x - 18 * v, 36 * v, 49 + 27 * n, 6, 11.5)),
            note(x, 171, 'Step', 'mid'),
            blockArrow('adam-full', from, Math.sign(share) * 132, 199, 18, 24),
            note(x, 230, words[0], 'mid strong'),
            note(x, 247, words[1] ? `of ${words[1]}` : '', 'mid strong'),
          );
          const el = s('path', { class: 'adam-move' });
          add(el);
          return { el, from, share };
        });
        add(s('path', { class: 'adam-zero', d: 'M165 10V250' }));
        frame = (t) => sides.forEach(({ el, from, share }) => el.setAttribute('d', arrowPath(from, share * t * 132, 199, 18, 24)));
      }
      stage.append(svg);
      if (i === from + 1 && from >= 0) {
        frame(0);
        UI.tween(stage, 600, frame);
      } else frame(1);
    },
  });
}

/* ---------- see it happen: plain steps against Adam on the course model ---------- */

/** Runs survive a rebuild of the figure, so leaving half-way through loses nothing. */
const races = new Map<number, ReturnType<typeof race>>();

function raceDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'real', do: 'Train both. Which gets there first?' });
  const box = h('div.adam-race');
  let lr = 0.02;
  let busy = false;
  const current = (): ReturnType<typeof race> => {
    let r = races.get(lr);
    if (!r) races.set(lr, (r = race(lr)));
    return r;
  };
  const draw = (): void => {
    const r = current();
    const { plain, adam } = r.wrong;
    const most = Math.max(...[...plain, ...adam].filter(Number.isFinite));
    const top = most > 5 ? Math.ceil(most / 10) * 10 : 5;
    const c = UI.chart({
      w: 330,
      h: 214,
      pl: 28,
      pb: 26,
      label: 'How wrong each copy of the model is, as it trains',
      x: [0, nudges],
      y: [0, top],
      yt: top > 5 ? [0, top / 2, top] : [0, 2, 4],
      xt: [0, 100],
      xl: `${nudges} nudges`,
    });
    const lines = (
      [
        ['plain', 'Plain steps', plain],
        ['adam', 'Adam', adam],
      ] as const
    ).map(([rule, name, values]) => {
      const points = values.flatMap((y, k) => (Number.isFinite(y) ? [[k * every, y] as const] : []));
      c.line(points, `ln adam-run ${rule}`);
      return { rule, name, at: points[points.length - 1] };
    });
    if (r.done) {
      // each name sits by the end of its line: the higher line's above it, the lower one's below it if there is room
      const low = lines[0].at[1] < lines[1].at[1] ? 0 : 1;
      lines.forEach(({ rule, name, at }, k) => {
        const y = c.sy(at[1]);
        const below = k === low && y + 24 < c.H - c.pb;
        c.text(at[0], at[1], name, `adam-name ${rule}`, at[0] < 90 ? 'start' : 'end').setAttribute(
          'y',
          String(Math.max(15, y + (below ? 19 : -9))),
        );
      });
    } else c.dot(0, plain[0], 5);
    set(box, h('p.adam-axis-name', 'How wrong (lower is better)'), c.el);
    const finished = r.done === nudges;
    pick.querySelectorAll('button').forEach((b) => (b.disabled = busy));
    go.disabled = busy;
    go.textContent = busy ? 'Training…' : finished ? 'Train again' : 'Train both';
    const say = busy
      ? 'Both copies are training, one nudge at a time.'
      : finished
        ? verdict(r.wrong)
        : 'Both copies start out equally wrong. Which one will be less wrong after the same nudges?';
    f.say({
      idea: say,
      closer: finished ? `${say} <small>“How wrong” is the loss.</small>` : say,
      full: finished ? `${say} <small>Loss on all sentences, measured every ${every} nudges.</small>` : say,
    });
  };
  const run = (): void => {
    if (current().done === nudges) races.delete(lr);
    const r = current();
    let drawn = -1;
    busy = true;
    draw();
    UI.work(
      host,
      () => {
        const over = r.step();
        if (r.wrong.plain.length !== drawn) {
          drawn = r.wrong.plain.length;
          if (!over) draw();
        }
        return over;
      },
      () => {
        busy = false;
        draw();
      },
    );
  };
  const pick = UI.chips(
    [0.02, 0.2],
    lr,
    (v) => {
      lr = v;
      draw();
    },
    { label: 'Step size' },
  );
  const go = UI.btn('Train both', run, 'sm go');
  f.body.append(h('div.adam-controls', h('span', { 'aria-hidden': 'true' }, 'Step size'), pick, go));
  f.side.append(box);
  draw();
}

/* ---------- the maths, gently: an average that starts at nothing ---------- */

function empty(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Adam’s rule, invented slopes', do: 'Add slopes and watch the average catch up' });
  const stage = h('div.adam-fill');
  const draw = (n: number): void => {
    const share = UI.pct(filled(n));
    const bar = (label: string, width: string, value: string) =>
      h('div.adam-fill-bar', h('span', label, h('b', value)), h('i', h('u', { style: { width } })));
    set(
      stage,
      h(
        'div.adam-fill-slopes',
        { role: 'img', 'aria-label': `${n} of 5 slopes so far, all the same` },
        ...Array.from({ length: 5 }, (_, k) => (k < n ? h('span.on', '→') : h('span'))),
      ),
      bar('What the average says', `${filled(n) * 100}%`, share),
      bar('The true average', '100%', '100%'),
    );
    f.say({
      idea: `The average starts at nothing, so early on it reads too low. Adam divides by how much it has filled, here ${share}.`,
      closer: `The average starts at nothing, so early on it reads too low. Adam divides by how much it has filled, here ${share}.`,
      full: `The average keeps 0.9 of its old value each time, so after ${n} it has filled 1 − 0.9<sup>${n}</sup> = ${share}. Adam divides by that.`,
    });
  };
  f.body.append(UI.slider({ label: 'How many slopes so far', min: 1, max: 5, value: 1, on: draw }).el);
  f.side.append(stage);
  draw(1);
}

export default defineVisuals({
  'adam-agree': agree,
  'adam-race': raceDemo,
  'adam-step': learningStep,
  'adam-empty': empty,
});
