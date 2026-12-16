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

function guide(count: number, render: (step: number) => void) {
  let step = 0;
  const counter = h('strong');
  const draw = (): void => {
    counter.textContent = `Step ${step + 1} of ${count}`;
    const focused = document.activeElement;
    back.disabled = step === 0;
    next.disabled = step === count - 1;
    if (back.disabled && focused === back) next.focus();
    if (next.disabled && focused === next) restart.focus();
    render(step);
  };
  const back = UI.btn(
    'Back',
    () => {
      step--;
      draw();
    },
    'sm ghost',
  );
  const next = UI.btn(
    'Next',
    () => {
      step++;
      draw();
    },
    'sm go',
  );
  const restart = UI.btn(
    'Restart',
    () => {
      step = 0;
      draw();
    },
    'sm ghost',
  );
  return {
    el: h('div.adam-guide', counter, tray(back, next, restart)),
    reset: () => {
      step = 0;
      draw();
    },
    seek: (value: number) => {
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
  const tour = guide(13, (step) => {
    const x = trace([slope])[0];
    const arrow = slope > 0 ? '→' : slope < 0 ? '←' : '•';
    const sign = slope > 0 ? '+' : '';
    const frames: Frame[] = [
      [
        'Read the slope',
        h('div', caption(`Slope ${arrow} ${sign}${slope}`), bead(start), caption('Predict the bead’s move')),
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
        h('div', caption(`Signed clue ${slope}`), take(0.5, fmt(x.signed)), caption(`Square clue ${x.squared}`), take(0.5, fmt(x.squares))),
        `Half of ${slope} is ${fmt(x.signed)}. Half of ${x.squared} is ${x.squares}.`,
        '1 − β₁ and 1 − β₂ are the new shares.',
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
        'm₁ = β₁ m₀ + (1 − β₁) g₁. v₁ = β₂ v₀ + (1 − β₂) g₁².',
        'These totals are the first moment and second raw moment.',
      ],
      [
        'Find the filled share',
        halves('Empty half', 'Filled half'),
        '1 whole − 0.5 empty = 0.5 filled',
        '1 − β₁ and 1 − β₂ are the filled shares at the first step.',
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
        'v̂₁ = v₁ / (1 − β₂), the corrected second moment.',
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
        bead(x.position, true),
        `${start} − (${near(x.amount)}) ≈ ${near(x.position)}`,
        'θ₁ = θ₀ − α × m̂₁ / (√v̂₁ + ε). θ₁ is the new bead position.',
        slope === 0 ? 'The bead stays at 5.' : `The bead moves ${slope > 0 ? 'left' : 'right'} to about ${near(x.position)}.`,
      ],
    ];
    const [title, mark, working, notation, say] = frames[step];
    set(stage, h('strong', title), mark, numeric(working), detail(notation));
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
      'Each total adds one retained and one fresh amount.',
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
  });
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
  f.side.append(stage);
  tour.reset();
}

function bead(position: number, move = false): HTMLElement {
  const dot = h('span.adam-dot', { cls: move && position !== start && UI.motion() ? 'adam-glide' : null });
  dot.style.left = `${50 + (position - start) * 300}%`;
  return h(
    'div',
    h('div.adam-number-line', h('span.adam-rail'), dot),
    h('div.adam-axis', '← 4.85', h('b', `Bead ${near(position)}`), '5.15 →'),
  );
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
      tray(`Signed ${fmt(x.signed)}`, `Squares ${x.squares}`),
      numeric(`Steady: ${steady.signed} signed, ${steady.squares} squared.`),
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
