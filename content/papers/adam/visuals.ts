import { h, set, UI } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { guard, histories, rate, relativeTime, retention, start, trace } from './model';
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

function guide(count: number, render: (step: number) => void, host?: HTMLElement) {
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
      if (!host || player?.on || step === count - 1) {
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
    el: h('div.adam-guide', counter, tray(back, next, host ? play : h('span', { hidden: true }), restart)),
    reset: () => {
      stop();
      step = 0;
      draw();
    },
    seek: (value: number) => {
      stop();
      step = value;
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

function history(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Reverse the middle slope and watch both tracks' });
  let choice: keyof typeof histories = 'Reversing';
  const stage = h('div.adam-stage');
  const ticks = guide(3, (step) => {
    scrub.set(step + 1);
    const slopes = histories[choice].slice(0, step + 1);
    const x = trace(slopes)[step];
    const steady = trace(histories.Steady)[step];
    const weights = slopes.map((_, i) => (1 - retention) * retention ** (step - i));
    const weightsOf = (fn: (slope: number) => number) => slopes.map((slope, i) => fmt(weights[i] * fn(slope))).join(' + ');
    set(
      stage,
      h(
        'div.adam-history',
        ...slopes.map((slope, i) => {
          const item = h('span', slope < 0 ? '← −2' : '→ +2', square(2), h('small.depth-full', `× ${weights[i]}`));
          item.style.setProperty('--adam-share', `${weights[i] * 190}%`);
          return item;
        }),
      ),
      h(
        'div.adam-pair',
        ...[
          ['Signed', x.signed, steady.signed],
          ['Squares', x.squares, steady.squares],
        ].map(([label, current, ghost]) =>
          h(
            'div',
            caption(`${label} ${fmt(Number(current))}`),
            h(
              'div.adam-history-meter',
              h('i', { style: { width: `${Math.abs(Number(current)) * 12.5}%`, left: `${50 + Math.min(0, Number(current)) * 12.5}%` } }),
              h('i.adam-history-ghost', { style: { width: `${Number(ghost) * 12.5}%` }, title: 'Steady' }),
            ),
          ),
        ),
      ),
      numeric(`Outline: steady slopes give ${steady.signed} signed and ${steady.squares} squared.`),
      detail(`Signed: ${weightsOf((s) => s)} = ${fmt(x.signed)}. Squares: ${weightsOf((s) => s ** 2)} = ${x.squares}.`),
      detail(`÷ ${x.filled} gives ≈ ${near(x.direction)} signed, ${x.sizeSquared} squared.`),
    );
    const movement = `Bead: ${near(Math.abs(x.amount))} units ${x.amount < 0 ? 'right' : 'left'}.`;
    f.say({ idea: movement, closer: `${movement} Old weights halve.`, full: `${movement} Each term is clue × weight.` });
  });
  const scrub = UI.slider({ label: 'History tick', min: 1, max: 3, value: 1, on: (v) => ticks.seek(v - 1) });
  f.body.append(
    UI.chips(
      ['Reversing', 'Steady'],
      choice,
      (v) => {
        choice = v;
        ticks.reset();
      },
      { label: 'History' },
    ),
    scrub.el,
    ticks.el,
  );
  f.side.append(stage);
  ticks.reset();
}

function empty(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Change what the trays keep, then fill them' });
  const stage = h('div.adam-stage');
  let keep = retention;
  let tick = 0;
  let correct = false;
  const draw = (): void => {
    const x = trace([2, 2, 2], keep)[tick];
    const shares = Array.from({ length: tick + 1 }, (_, i) => (1 - keep) * keep ** i);
    const tub = (label: string, raw: number, filled: number) =>
      h(
        'div',
        caption(label),
        h(
          'div.adam-shares',
          ...shares.map((share) => {
            const piece = h('span');
            piece.style.width = `${(100 * share) / (correct ? x.filled : 1)}%`;
            return piece;
          }),
          correct ? h('i.adam-original-fill', { style: { width: `${100 * x.filled}%` }, 'aria-hidden': 'true' }) : null,
        ),
        caption(correct ? `Corrected ${filled}` : `Raw ${raw}`),
      );
    set(
      stage,
      h('div.adam-pair', tub('Signed clues', x.signed, x.direction), tub('Squared clues', x.squares, x.sizeSquared)),
      caption(correct ? `Outline: original filled share ${fmt(x.filled)}` : `Empty ${fmt(x.empty)} · filled ${fmt(x.filled)}`),
      numeric(`Raw ${fmt(x.signed)} and ${fmt(x.squares)}. Observed 2 and 4.`),
      detail(
        `Empty share: ${Array(tick + 1)
          .fill(keep)
          .join(' × ')} = ${fmt(x.empty)}.`,
      ),
      correct ? detail(`Divide by 1 − ${fmt(x.empty)}: ${fmt(x.signed)} → 2, ${fmt(x.squares)} → 4.`) : null,
    );
    const answer = correct ? 'Scale the filled share up to one whole tray.' : 'The blank space gets smaller as observations arrive.';
    f.say({
      idea: answer,
      closer: 'Both tracks keep the same share here.',
      full: correct ? 'The divisor is one whole minus the empty share.' : 'Each tick multiplies the empty share by retention.',
    });
  };
  const tour = guide(3, (step) => {
    tick = step;
    draw();
  });
  f.body.append(
    UI.chips(
      ['Keep half', 'Keep three quarters'],
      'Keep half',
      (v) => {
        keep = v === 'Keep half' ? 0.5 : 0.75;
        tour.reset();
      },
      { label: 'Retained share' },
    ),
    UI.chips(
      ['Raw', 'Corrected'],
      'Raw',
      (v) => {
        correct = v === 'Corrected';
        draw();
      },
      { label: 'Tray reading' },
    ),
    tour.el,
  );
  f.side.append(stage);
  tour.reset();
}

function results(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Published results', do: 'Choose a task, then reveal the matching study' });
  const stage = h('div.adam-stage');
  let network = false;
  let revealed = false;
  let count = 3;
  const draw = (): void => {
    const time = relativeTime(count);
    const tiles = (n: number, extra = 0) =>
      h('div.adam-time', ...Array.from({ length: n + extra }, (_, i) => h(i < n ? 'i' : 'i.adam-time-range')));
    set(
      stage,

      h('strong', revealed ? (network ? 'Adam ahead of SFO early' : 'Adam and AdaGrad kept pace') : 'Compare training costs'),
      revealed
        ? numeric(network ? 'MNIST · cross-entropy plus weight decay' : 'IMDB logistic regression · training negative log likelihood')
        : null,
      revealed && network
        ? h(
            'div',
            caption(`Adam · ${time.adam} relative time units`),
            tiles(time.adam),
            caption(`SFO · ${time.low}–${time.high} relative time units`),
            tiles(time.low, time.high - time.low),
          )
        : null,
      revealed
        ? detail(
            network
              ? `Fig. 2(b) · passes and clock time. SFO: ${count} × 5 to ${count} × 10 units.`
              : 'Figure 1, IMDB panel · cost versus full passes through the training data.',
          )
        : null,
    );
    slider.el.hidden = !network || !revealed;
    const result = !revealed
      ? 'Reveal the comparison used in the paper.'
      : network
        ? 'Adam made faster early progress than SFO.'
        : 'Adam and AdaGrad reduced training cost at similar speeds.';
    f.say({
      idea: result,
      closer: revealed
        ? network
          ? 'Each tile is one Adam iteration of time.'
          : 'Both methods trained on the same sparse word counts.'
        : 'The tasks test different models.',
      full: revealed
        ? network
          ? 'Equal iteration counts can make different progress.'
          : 'Each horizontal step in Figure 1 is a pass over the dataset.'
        : 'Read each result against its training objective.',
    });
  };
  const slider = UI.slider({
    label: 'Iterations',
    value: count,
    min: 1,
    max: 5,
    on: (v) => {
      count = v;
      draw();
    },
  });
  const reveal = UI.btn(
    'Show AdaGrad',
    () => {
      revealed = true;
      draw();
    },
    'sm go',
  );
  f.body.append(
    h(
      'div.adam-results-controls',
      UI.chips(
        ['IMDB', 'Multilayer MNIST'],
        'IMDB',
        (v) => {
          network = v === 'Multilayer MNIST';
          revealed = false;
          reveal.textContent = network ? 'Show SFO' : 'Show AdaGrad';
          draw();
        },
        { label: 'Task' },
      ),
      reveal,
    ),
    slider.el,
  );
  f.side.append(stage);
  draw();
}

export default defineVisuals({
  'adam-step': learningStep,
  'adam-history': history,
  'adam-results': results,
  'adam-empty': empty,
});
