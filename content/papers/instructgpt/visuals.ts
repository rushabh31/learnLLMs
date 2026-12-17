import { UI, h, s, set, type Child } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { depth, story, type Beat } from '@/visuals/story';
import { comparison, objective, promptLoss, results } from './model';
import './figures.css';

const fmt = (n: number): string => String(+n.toFixed(3)).replace('-', '−');
const pct = (n: number): string => (100 * n).toFixed(1) + '%';
const chanceDigits = (n: number): string => Number(n.toPrecision(5)).toString();

/** Back, Next and Restart for the two arithmetic steppers of the deeper depths. */
function walk(size: number, render: (step: number, moving: boolean) => void) {
  let step = 0;
  const count = h('output.ig-count', { 'aria-live': 'polite' });
  const show = (moving: boolean): void => {
    back.disabled = step === 0;
    next.disabled = step === size - 1;
    count.textContent = `Step ${step + 1} of ${size}`;
    render(step, moving);
  };
  const go = (n: number): void => {
    const focused = document.activeElement;
    step = n;
    show(true);
    if (focused === back && back.disabled) next.focus();
    if (focused === next && next.disabled) back.focus();
  };
  const back = UI.btn('Back', () => go(step - 1), 'sm');
  const next = UI.btn('Next', () => go(step + 1), 'sm');
  return {
    bar: h(
      'div.ig-toolbar',
      back,
      next,
      UI.btn('Restart', () => go(0), 'sm'),
      count,
    ),
    refresh: () => render(step, true),
    start: () => show(false),
  };
}

/* ---------- the idea: one instruction, from a rambling reply to a good one ---------- */

// Every reply and every mark below is invented.
const ramble = 'The cat is sleeping peacefully on the soft mat.';
const shown = 'Curled, warm, asleep.';
const practised = 'Soft, still, dreaming.';
const replies = ['Small sleepy cat.', 'The cat sleeps soundly.', 'A cat is asleep on the mat.'];
/** The scorer's mark for first, second and third place, out of 100. */
const marks = [90, 56, 24];
const words = (reply: string): string => `${reply.split(' ').length} words`;

const bar = (value: number): HTMLElement => h('span.ig-mark', h('i', { style: { width: value + '%' } }));
const card = (reply: string, ...rest: Child[]): HTMLElement => h('div.ig-card', h('span', reply), rest);
const who = (label: string, person = false): HTMLElement =>
  h(
    'div.ig-who',
    person
      ? s(
          'svg',
          { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
          s('circle', { cx: 12, cy: 7, r: 5 }),
          s('path', { d: 'M2 23c0-6 4-9 10-9s10 3 10 9z' }),
        )
      : null,
    label,
  );

function route(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Step through one instruction', tag: 'sketch' });
  let order = [0, 1, 2];
  const swap = UI.btn(
    'Swap first two',
    () => {
      order = [order[1], order[0], order[2]];
      board.go(board.at);
    },
    'sm',
  );
  const beat = (title: string, idea: string, closer = idea, full = closer): Beat => ({ title, say: { idea, closer, full } });
  const follow = 'Change the person’s order and the scorer’s marks follow.';
  const board = story(f, {
    label: 'One instruction, from a first reply to a better one',
    beats: [
      beat('The model rambles', 'Trained only to continue text, the model writes something true and ignores the request.'),
      beat(
        'A person shows',
        'A person writes a good answer. The model is trained to imitate answers like it.',
        undefined,
        'A person writes a good answer. Training on such answers gives the paper’s <b>supervised model</b>.',
      ),
      beat('A person ranks', 'The model answers several ways. A person puts them in order, best first.', follow),
      beat(
        'A scorer learns the order',
        'A second model learns to give marks that agree with the person’s order.',
        follow,
        follow + ' The paper calls the scorer a <b>reward model</b>.',
      ),
      beat(
        'The model practises',
        'The model writes, the scorer marks, and the model is nudged towards higher marks. Now it does as asked.',
        undefined,
        'The model writes, the scorer marks, and a method called <b>PPO</b> nudges the model towards higher marks.',
      ),
    ],
    draw(stage, i, from) {
      if (depth() < 2) order = [0, 1, 2];
      swap.disabled = i !== 2 && i !== 3;
      const ranked = order.map((id, place) =>
        h(
          'div.ig-card.ig-ranked',
          h('b', { cls: i === 2 && !place ? 'ig-look' : '' }, place + 1),
          h('span', replies[id]),
          i === 3 ? bar(marks[place]) : null,
        ),
      );
      const scenes: Child[][] = [
        [who('The model writes'), card(ramble), h('b.ig-pill.ig-look', words(ramble))],
        [
          who('A person writes', true),
          h('div.ig-card.ig-ring', h('span', shown)),
          h('div.ig-arrow', '↓ the model learns to imitate it'),
          h('div.ig-card.ig-model', 'The model'),
        ],
        [who('A person ranks them, best first', true), ranked],
        [who('The scorer gives each one a mark'), ranked],
        [
          h(
            'div.ig-duo',
            card(ramble, h('small', 'Before · scorer’s mark'), bar(22)),
            h('div.ig-arrow', h('span', 'practice')),
            h('div.ig-card.ig-ring', h('span', practised), h('small', 'After · ', h('b.ig-look', words(practised))), bar(94)),
          ),
        ],
      ];
      const scene = h('div.ig-beat', h('p.ig-ask', 'Asked: “Describe the sleeping cat in exactly three words”'), scenes[i]);
      stage.append(scene);
      if (i < 3 || i !== from + 1 || !UI.motion()) return;
      const fills = [...scene.querySelectorAll<HTMLElement>('.ig-mark i')].map((el) => [el, parseFloat(el.style.width)] as const);
      UI.tween(stage, 600, (t) => fills.forEach(([el, to]) => (el.style.width = to * t + '%')));
    },
  });
  board.extra.append(h('div.ig-swap.depth-closer', swap));
}

/* ---------- see it happen: how wrong the scorer counts as being ---------- */

function pair(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Move the gap between the two marks', tag: 'Paper’s formula, invented marks' });
  const first = bar(50);
  const last = bar(50);
  const wrong = bar(0);
  const line = h('code.ig-formula.depth-full');
  const fill = (el: HTMLElement, value: number): void => {
    (el.firstElementChild as HTMLElement).style.width = value + '%';
  };
  const draw = (gap: number): void => {
    const c = comparison(gap, 0);
    fill(first, 50 + 13 * gap);
    fill(last, 50 - 13 * gap);
    // the longest bar is the cost at the far left of the slider
    fill(wrong, (100 * c.loss) / comparison(-3, 0).loss);
    line.textContent = `−ln( chance ) = ${c.loss.toFixed(2)}`;
    const idea =
      gap < 0
        ? 'The scorer has them the <b>wrong way round</b>. This counts as very wrong, and the nudge is large.'
        : gap === 0
          ? 'The scorer <b>cannot tell them apart</b>. That counts as wrong, and it is nudged.'
          : gap < 1.5
            ? 'The scorer <b>leans the right way</b>, but it is not sure. It still gets a small nudge.'
            : 'The scorer <b>agrees with the person</b>. Almost nothing to fix.';
    const closer = `${idea} It gives the preferred answer a <b>${Math.round(100 * c.chance)}%</b> chance of being better.`;
    f.say({ idea, closer, full: closer });
  };
  const slider = UI.slider({
    label: 'Scorer’s mark for the preferred answer, minus its mark for the other',
    min: -3,
    max: 3,
    step: 0.5,
    value: 0,
    fmt: (v) => (v > 0 ? '+' : '') + fmt(v),
    on: draw,
  });
  f.body.append(slider.el);
  f.side.append(
    h(
      'div.ig-pairfig',
      card(replies[0], h('small', 'Person’s choice · scorer’s mark'), first),
      card(replies[2], h('small', 'The other · scorer’s mark'), last),
      h('div.ig-wrong', h('b', 'How wrong the scorer is'), wrong),
      line,
    ),
  );
  draw(0);
}

function tile(label: string, value: string, cls = ''): HTMLElement {
  return h('div.ig-tile', { class: 'ig-tile ' + cls }, h('small', label), h('b', value));
}

type Shape = 'add' | 'subtract' | 'share' | 'growth' | 'weight' | 'divide';
interface Move {
  title: string;
  answer: string;
  caption: string;
  notation: string;
  shape: Shape;
  tiles: readonly [string, number][];
  lanes?: readonly (readonly [number, number])[];
}

function moveDrawing(move: Move, animate: boolean): HTMLElement {
  const reverseGrowth = move.shape === 'growth' && move.title !== 'Grow one unit';
  const tiles = h(
    'div.ig-tiles',
    move.tiles.map(([name, value]) => tile(name, reverseGrowth ? chanceDigits(value) : fmt(value))),
  );
  const result = h('div.ig-answer.ig-active', { 'data-moving': animate }, move.answer);
  const scale = Math.max(1, ...move.tiles.map(([, v]) => Math.abs(v)), Math.abs((move.tiles[0]?.[1] ?? 0) * (move.tiles[1]?.[1] ?? 0)));
  const width = (x: number): string => `${Math.min(100, (100 * Math.abs(x)) / scale)}%`;
  const first = move.tiles[0]?.[1] ?? 0;
  const second = move.tiles[1]?.[1] ?? 0;
  const visual = h('div.ig-marks', { 'aria-hidden': 'true', 'data-shape': move.shape, 'data-moving': animate });
  if (move.lanes) {
    const limit = Math.max(1, ...move.lanes.flat().map(Math.abs));
    for (const [whole, part] of move.lanes) {
      const length = (v: number): string => (100 * Math.abs(v)) / limit + '%';
      visual.append(
        h('div.ig-lane', h('i.ig-reference', { style: { width: length(whole) } }), h('i.ig-active', { style: { width: length(part) } })),
      );
    }
  } else
    switch (move.shape) {
      case 'subtract': {
        const min = Math.min(0, first, first - second) - 0.25;
        const max = Math.max(0, first, first - second) + 0.25;
        const left = (n: number): string => `${(100 * (n - min)) / (max - min)}%`;
        visual.append(
          h('span.ig-zero', { style: { left: left(0) } }, '0'),
          h('span.ig-pointer', { style: { left: left(first) } }, '●'),
          h('span.ig-pointer.ig-destination', { style: { left: left(first - second) } }, second >= 0 ? '◀' : '▶'),
        );
        break;
      }
      case 'growth': {
        const reverse = reverseGrowth;
        if (reverse && move.tiles.length > 1) {
          visual.append(
            ...move.tiles.map(([label, ratio]) =>
              h('span.ig-growth-current', `${label.slice(-1)}: ${fmt(Math.log(ratio))} ← ${fmt(ratio)}`),
            ),
          );
          break;
        }
        const exponent = reverse ? Math.log(first) : first;
        const values = exponent === 0 ? [-1, 0, 1] : [0, exponent / 2, exponent].sort((a, b) => a - b);
        visual.append(
          ...values.map((power) => {
            const growth = reverse ? chanceDigits(Math.exp(power)) : fmt(Math.exp(power));
            const caption = reverse ? fmt(power) + ' ← ' + growth : fmt(power) + ' → ' + growth;
            return h('span', { class: power === exponent ? 'ig-growth-current' : '' }, caption);
          }),
        );
        break;
      }
      case 'add': {
        const total = move.tiles.reduce((sum, [, value]) => sum + Math.abs(value), 0);
        const strip = (value: number, index: number) =>
          h('i.ig-add-strip', {
            cls: value < 0 ? 'ig-negative' : index % 2 ? 'ig-alt' : '',
            style: { width: (total ? (100 * Math.abs(value)) / total : 0) + '%' },
          });
        if (move.tiles.some(([, value]) => value < 0) || total === 0) {
          const tracks = [-1, 1].map((sign) =>
            h('span.ig-sum-half', ...move.tiles.flatMap(([, value], i) => (Math.sign(value) === sign ? [strip(value, i)] : []))),
          );
          visual.append(h('span.ig-signed-sum', tracks[0], h('b', '0'), tracks[1]));
        } else {
          visual.append(...move.tiles.flatMap(([, value], i) => (value ? [strip(value, i)] : [])));
        }
        break;
      }
      case 'divide':
        visual.append(...Array.from({ length: second }, () => h('i.ig-tray', { style: { width: 100 / second + '%' } })));
        break;
      case 'share': {
        const share = second ? Math.min(1, Math.abs(first / second)) : 0;
        visual.append(h('i', { style: { width: `${share * 100}%` } }), h('i.ig-alt', { style: { width: `${(1 - share) * 100}%` } }));
        break;
      }
      case 'weight':
        visual.append(
          h(
            'div.ig-whole',
            { style: { width: width(first * Math.max(1, second)) } },
            h('i', { style: { width: (100 * second) / Math.max(1, second) + '%' } }),
          ),
        );
        break;
    }
  return h('div.ig-work', h('b', move.title), tiles, visual, result, h('div.depth-full.ig-note', move.notation));
}

function loss(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Try a tie or swap the winner.', tag: 'Real maths' });
  const scene = h('div');
  let a = 2;
  let b = 1;
  let aWins = true;
  let shift = 0;
  const steps = walk(10, draw);
  const aSlider = UI.slider({
    label: 'Answer A score',
    min: -2,
    max: 4,
    value: a,
    on: (v) => {
      a = v;
      steps.refresh();
    },
  });
  const bSlider = UI.slider({
    label: 'Answer B score',
    min: -2,
    max: 4,
    value: b,
    on: (v) => {
      b = v;
      steps.refresh();
    },
  });
  const shiftControl = UI.btn(
    'Both +1',
    () => {
      shift = shift ? 0 : 1;
      shiftControl.setAttribute('aria-pressed', String(Boolean(shift)));
      steps.refresh();
    },
    'sm ghost',
  );
  shiftControl.setAttribute('aria-label', 'Both +1');
  shiftControl.setAttribute('aria-pressed', 'false');
  const winner = UI.seg(
    [
      [1, 'A wins'],
      [0, 'B wins'],
    ],
    1,
    (v) => {
      aWins = Boolean(v);
      steps.refresh();
    },
    { label: 'Human preference' },
  );

  function draw(i: number, animate: boolean): void {
    const hi = (aWins ? a : b) + shift;
    const lo = (aWins ? b : a) + shift;
    const c = comparison(hi, lo);
    const group = promptLoss([hi, lo, shift]);
    const groupCount = group.losses.length;
    const row = (title: string, answer: string, shape: Shape, tiles: Move['tiles'], caption: string, notation: string): Move => ({
      title,
      answer,
      shape,
      tiles,
      caption,
      notation,
    });
    const moves = [
      row(
        'Find the gap',
        `${fmt(c.gap)} ${Math.abs(c.gap) === 1 ? 'point' : 'points'}`,
        'subtract',
        [
          ['Winner', hi],
          ['Rival', lo],
        ],
        'Start at the winner and subtract the rival’s score.',
        `Gap d = r_w − r_l = ${fmt(hi)} − (${fmt(lo)}). Each r is a scorer point total.`,
      ),
      row(
        'Grow one unit',
        `${fmt(c.odds)} to 1`,
        'growth',
        [['Gap', c.gap]],
        'The growth table shows how a larger gap buys more odds units for the winner. Zero buys one.',
        `Winner’s odds units are exp(d) = e raised to ${fmt(c.gap)}. The base e is about 2.718.`,
      ),
      row(
        'Put the odds together',
        `${fmt(c.total)} total odds units`,
        'add',
        [
          ['Winner units', c.odds],
          ['Rival units', 1],
        ],
        'Join the two strips to count all odds units.',
        `Total = exp(d) + 1 = ${fmt(c.odds)} + 1.`,
      ),
      row(
        'Take the winner’s share',
        pct(c.chance),
        'share',
        [
          ['Winner units', c.odds],
          ['Total units', c.total],
        ],
        'The shaded share is the scorer’s estimated chance that the winner beats the rival.',
        `p = ${fmt(c.odds)} ÷ ${fmt(c.total)}. Turning a gap into this share is called the sigmoid, σ(d).`,
      ),
      row(
        'Take the natural log',
        fmt(c.log),
        'growth',
        [['Winner’s share', c.chance]],
        'The natural log of the share is the power you raise e to in order to get it. Below one, the power is negative.',
        `ln(p) means the power of e that gives p. For p ≈ ${chanceDigits(c.chance)}, ln(p) ≈ ${fmt(c.log)}.`,
      ),
      row(
        'Reverse the sign',
        `${fmt(c.loss)} cost`,
        'subtract',
        [
          ['Start', 0],
          ['Natural log', c.log],
        ],
        'A miss should cost a positive amount. At a tie the cost is about 0.693.',
        `Pair loss = −ln(σ(r_w − r_l)) ≈ −(${fmt(c.log)}).`,
      ),
      row(
        'Count each pairing twice',
        '6 ordered meetings',
        'weight',
        [
          ['Answers', 3],
          ['Rivals each', 2],
        ],
        'Each of the three answers can meet two others.',
        'K = 3 answers. K × (K − 1) = 3 × 2. Both directions are counted here.',
      ),
      row(
        'Keep one of each meeting',
        `${groupCount} unique pairs`,
        'divide',
        [
          ['Ordered meetings', 6],
          ['Directions each', 2],
        ],
        'Group the meetings into twos and keep one from each.',
        'Unique pairs = 6 ÷ 2. The higher rank is the winner in each.',
      ),
      row(
        'Add up the pair costs',
        `${fmt(group.sum)} total cost`,
        'add',
        group.losses.map((value, j): [string, number] => [['Top vs middle', 'Top vs last', 'Middle vs last'][j], value]),
        'Add one cost strip for each pair, in the group with a third answer.',
        `The third score starts at zero. Sum = ${group.losses.map(fmt).join(' + ')} using rounded costs.`,
      ),
      row(
        'Split the cost equally',
        `${fmt(group.average)} mean cost`,
        'divide',
        [
          ['Total cost', group.sum],
          ['Unique pairs', groupCount],
        ],
        'Share among the pairs, then average these per-prompt costs across prompts.',
        `Prompt loss ≈ ${fmt(group.sum)} ÷ ${groupCount}. Equation 1 averages each group once, then takes a mean across prompts.`,
      ),
    ];
    set(scene, moveDrawing(moves[i], animate));
    const move = moves[i];
    f.say({
      idea: move.caption,
      closer: i < 6 ? 'A tie gives a half share and costs about 0.693.' : `Third answer score: ${shift}. It ranks last.`,
      full: i < 6 ? 'Shift both scores. The cost stays fixed.' : `Third answer score: ${shift}. Recalculate all three pairs.`,
    });
  }
  f.body.append(h('div.ig-controls', aSlider.el, bSlider.el), h('div.ig-toolbar', winner, shiftControl), steps.bar);
  f.side.append(scene);
  steps.start();
}

function evidence(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Which answer did readers prefer?', tag: 'Paper’s numbers' });
  const split = ({ against, score }: (typeof results)[number]): HTMLElement =>
    h(
      'div.ig-split',
      h('span', `${against}: `, h('b', `${score} in 100`)),
      bar(score),
      h('small', h('span', `InstructGPT ${score}`), h('span', `GPT-3 ${100 - score}`)),
    );
  f.side.append(h('div.ig-results', results.map(split), h('p.note', 'Section 4.1 of the paper.')));
  const [plain, few] = results;
  f.say({
    idea: 'Readers chose InstructGPT more often both times. The worked examples helped GPT-3, but not enough to catch up.',
    closer:
      'These are the two models compared directly. Figure 1 of the paper compares every model with a different one, so its numbers differ.',
    full: `The paper reports <b>${plain.score} ± ${plain.error}%</b> and <b>${few.score} ± ${few.error}%</b> for its largest InstructGPT model, compared directly.`,
  });
}

function drift(host: HTMLElement): void {
  const f = UI.fig(host);
  f.el
    .querySelector('.fig-do')
    ?.append(h('span.depth-before-full', 'Move the leash from loose to tight'), h('span.depth-full', 'Step through the paper’s objective'));
  f.el
    .querySelector('.fig-top')
    ?.append(h('span.live.sketch.depth-before-full', 'Illustration'), h('span.live.sketch.depth-full', 'Real maths'));
  const mark = bar(0);
  const far = bar(0);
  let loose = '';
  let full = '';
  const say = (): void => f.say({ idea: loose, closer: loose, full });
  const tie = (v: number): void => {
    // invented: a tighter leash costs some of the mark and saves much more of the distance
    for (const [el, value] of [
      [mark, 92 - 4.5 * v],
      [far, 94 - 8.4 * v],
    ] as const)
      (el.firstElementChild as HTMLElement).style.width = value + '%';
    loose =
      v < 4
        ? 'With almost no leash the model <b>chases marks</b> and may drift into odd writing the scorer happens to like.'
        : v < 7
          ? 'In between, the model <b>earns a good mark</b> without wandering far from the model it was.'
          : 'A tight leash <b>keeps it close</b> to the model it was, and it gains less.';
    say();
  };
  const leash = UI.slider({
    label: 'Leash',
    min: 0,
    max: 10,
    value: 0,
    lo: 'loose',
    hi: 'tight',
    fmt: (v) => (v < 4 ? 'loose' : v < 7 ? 'medium' : 'tight'),
    on: tie,
  });
  tie(0);
  const scene = h('div');
  let share = 0.75;
  let beta = 1;
  let mix = false;
  const steps = walk(12, draw);
  const shareSlider = UI.slider({
    label: 'Chance of A',
    min: 0.1,
    max: 0.9,
    step: 0.05,
    value: share,
    fmt: pct,
    on: (v) => {
      share = v;
      steps.refresh();
    },
  });
  const betaSlider = UI.slider({
    label: 'Drift weight',
    min: 0,
    max: 2,
    step: 0.25,
    value: beta,
    on: (v) => {
      beta = v;
      steps.refresh();
    },
  });
  const branch = UI.seg(
    [
      [0, 'PPO'],
      [1, 'PPO-ptx'],
    ],
    0,
    (v) => {
      mix = Boolean(v);
      steps.refresh();
    },
    { label: 'Training objective' },
  );
  function draw(i: number, animate: boolean): void {
    const o = objective(share, beta, mix);
    const row = (title: string, answer: string, shape: Shape, tiles: Move['tiles'], caption: string, notation: string): Move => ({
      title,
      answer,
      shape,
      tiles,
      caption,
      notation,
    });
    const per = (vals: readonly number[]): Move['tiles'] => [
      ['Answer A', vals[0]],
      ['Answer B', vals[1]],
    ];
    const moves = [
      row(
        'Divide by the reference chance',
        o.ratios.map(fmt).join(' and ') + ' times',
        'share',
        per(o.chances),
        'Compare each of the model’s chances with the starting model’s half share.',
        `Ratio = p ÷ q. The model’s chance p is ${o.chances.map(fmt).join(' or ')}. Reference q is 0.5 for each.`,
      ),
      row(
        'Take the natural log',
        o.logs.map(fmt).join(' and '),
        'growth',
        per(o.ratios),
        'The natural log of a ratio is the power you raise e to in order to get it. Below one, the power is negative.',
        `ln reverses e’s growth. ln(${fmt(o.ratios[0])}) and ln(${fmt(o.ratios[1])}).`,
      ),
      row(
        'Weight each log by its chance',
        o.weightedLogs.map(fmt).join(' and '),
        'weight',
        per(o.logs),
        'Each outcome’s log counts in proportion to how often the model picks it.',
        `p × ln(p ÷ q) = ${fmt(o.chances[0])} × (${fmt(o.logs[0])}) for A, ${fmt(o.chances[1])} × (${fmt(o.logs[1])}) for B.`,
      ),
      row(
        'Add the weighted log values',
        `${fmt(o.drift)} average drift`,
        'add',
        per(o.weightedLogs),
        'Individual contributions can be negative. Their sum is at least zero and vanishes when the chances agree.',
        'This average log ratio is the KL divergence from the starting model.',
      ),
      row(
        'Set the price of drift',
        `${fmt(o.deduction)} penalty`,
        'weight',
        [
          ['Average drift', o.drift],
          ['Drift weight', beta],
        ],
        'The drift weight says how many reward points each unit of drift costs.',
        `β × KL = ${fmt(beta)} × ${fmt(o.drift)}.`,
      ),
      row(
        'Weight each answer’s reward',
        o.weightedRewards.map(fmt).join(' and ') + ' points',
        'weight',
        per([2, 0]),
        `A happens ${pct(o.chances[0])} of the time and B happens ${pct(o.chances[1])} of the time.`,
        `p × r is ${fmt(o.chances[0])} × 2 for A and ${fmt(o.chances[1])} × 0 for B. r is each answer’s reward score.`,
      ),
      row(
        'Add the weighted rewards',
        `${fmt(o.reward)} expected reward`,
        'add',
        per(o.weightedRewards),
        'Add the weighted scores for the average reward you would get over many draws.',
        'E[r] means the reward averaged over answers drawn from the model.',
      ),
      row(
        'Subtract the drift penalty',
        `${fmt(o.subtotal)} reward after penalty`,
        'subtract',
        [
          ['Reward', o.reward],
          ['Penalty', o.deduction],
        ],
        'Pay for the drift from the model that learned from demonstrations.',
        `E[r] − β × KL ≈ ${fmt(o.reward)} − ${fmt(o.deduction)}.`,
      ),
      row(
        'Look at a pretraining example',
        'Half a chance',
        'share',
        [
          ['Parts matching', 1],
          ['Equal parts', 2],
        ],
        'This separate example represents a piece of the original training text.',
        'The model gives this piece chance 0.5.',
      ),
      row(
        'Take its natural log',
        fmt(o.pretrainLog),
        'growth',
        [['Pretraining chance', 0.5]],
        'One half is below one, so the power of e that gives it is negative.',
        'ln(0.5) is the natural log of the chance of that text.',
      ),
      row(
        'Weight the extra part',
        `${fmt(o.pretrain)} reward points`,
        'weight',
        [
          ['Log chance', o.pretrainLog],
          ['Pretraining weight', o.gamma],
        ],
        'The extra part is zero for PPO. Choose PPO-ptx to include it.',
        `γ × ln(0.5) = ${o.gamma} × (${fmt(o.pretrainLog)}). γ says how much the old text matters.`,
      ),
      row(
        'Combine the two parts',
        `${fmt(o.total)} objective`,
        'add',
        [
          ['After penalty', o.subtotal],
          ['Extra part', o.pretrain],
        ],
        'The model aims to make this total larger. The optional branch rewards assigning more chance to the old text.',
        `E[r] − β × KL + γ × E[ln chance] ≈ ${fmt(o.subtotal)} + (${fmt(o.pretrain)}). The second E averages over old text.`,
      ),
    ];
    moves[0].lanes = o.chances.map((p) => [0.5, p]);
    moves[2].lanes = o.logs.map((value, n) => [value, o.weightedLogs[n]]);
    moves[5].lanes = [
      [2, o.weightedRewards[0]],
      [0, 0],
    ];
    set(scene, moveDrawing(moves[i], animate));
    full = moves[i].caption;
    say();
  }
  f.body.append(
    h('div.depth-before-full', leash.el),
    h('div.depth-full.ig-steps', h('div.ig-controls', shareSlider.el, betaSlider.el), branch, steps.bar),
  );
  f.side.append(
    h('div.depth-before-full.ig-leash', h('b', 'Scorer’s mark'), mark, h('b', 'Distance from the starting model'), far),
    h('div.depth-full', scene),
  );
  steps.start();
}

export default defineVisuals({
  'ig-route': route,
  'ig-pair': pair,
  'ig-loss': loss,
  'ig-results': evidence,
  'ig-drift': drift,
});
