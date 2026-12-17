import { UI, h, set } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { comparison, objective, pairs, promptLoss, results } from './numbers';
import './visuals.css';

const fmt = (n: number): string => String(+n.toFixed(3)).replace('-', '−');
const pct = (n: number): string => (100 * n).toFixed(1) + '%';
const chanceDigits = (n: number): string => Number(n.toPrecision(5)).toString();

function walk(size: number, render: (step: number, moving: boolean) => void, host?: HTMLElement) {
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
      if (!host || player?.on || step === size - 1) {
        stop();
        return;
      }
      let last = performance.now();
      play.textContent = 'Pause';
      player = UI.loop(host, () => {
        const now = performance.now();
        if (now - last < 1600) return;
        last = now;
        go(step + 1);
        if (step === size - 1) stop();
      });
      player.stopped = stop;
    },
    'sm',
  );
  const count = h('output.ig-count', { 'aria-live': 'polite' });
  const go = (n: number): void => {
    step = n;
    const focused = document.activeElement;
    back.disabled = step === 0;
    next.disabled = play.disabled = step === size - 1;
    if (focused === back && back.disabled) next.focus();
    if (focused === next && next.disabled) back.focus();
    count.textContent = `Step ${step + 1} of ${size}`;
    render(step, true);
  };
  const back = UI.btn(
    'Back',
    () => {
      stop();
      go(step - 1);
    },
    'sm',
  );
  const next = UI.btn(
    'Next',
    () => {
      stop();
      go(step + 1);
    },
    'sm',
  );
  const restart = UI.btn(
    'Restart',
    () => {
      stop();
      go(0);
    },
    'sm',
  );
  const bar = h('div.ig-toolbar', back, next, host ? play : null, restart, count);
  return {
    bar,
    stop,
    refresh: () => render(step, true),
    start: () => {
      back.disabled = true;
      count.textContent = `Step 1 of ${size}`;
      render(0, false);
    },
  };
}

function tile(label: string, value: string, cls = ''): HTMLElement {
  return h('div.ig-tile', { class: 'ig-tile ' + cls }, h('small', label), h('b', value));
}

function route(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Follow one instruction.', tag: 'sketch', say: 'right' });
  const answer = ['The cat sleeps.', 'A cat is asleep.', 'The dog sleeps.'];
  const labels = ['A', 'B', 'C'];
  let rank = [0, 1, 2];
  const scene = h('div');
  let redraw: () => void;
  const up = UI.btn(
    'Swap first two',
    () => {
      rank = [rank[1], rank[0], rank[2]];
      redraw();
    },
    'sm',
  );
  const down = UI.btn(
    'Swap last two',
    () => {
      rank = [rank[0], rank[2], rank[1]];
      redraw();
    },
    'sm',
  );
  const choices = h('div.ig-toolbar', up, down);
  const steps = walk(
    5,
    (i, moving) => {
      redraw = () => {
        steps.stop();
        draw(i, true);
      };
      draw(i, moving);
    },
    host,
  );

  function draw(i: number, moving: boolean): void {
    const order = pairs(rank);
    const previous = new Map(
      [...scene.querySelectorAll<HTMLElement>('[data-reply]')].map((el) => [el.dataset.reply, el.getBoundingClientRect()]),
    );
    const oldWins = [...scene.querySelectorAll<HTMLElement>('.ig-wins i')];
    const previousDots = new Map(oldWins.map((dot) => [dot.dataset.win, dot.getBoundingClientRect()]));
    const slips = rank.map((id, index) =>
      h(
        'div.ig-slip',
        {
          'data-reply': labels[id],
          cls: index === 0 ? 'ig-active' : '',
        },
        h('b', labels[id]),
        h('span', answer[id]),
        i >= 2
          ? h(
              'span.ig-wins',
              {
                'aria-label': `${order.filter(([win]) => win === id).length} ranking wins`,
              },
              ...order.filter(([win]) => win === id).map(([, lose]) => h('i', { 'data-win': [id, lose].sort().join('-') }, '●')),
            )
          : null,
      ),
    );
    const scenes = [
      [tile('Person shows an answer', answer[0]), tile('Writer learns from examples', 'Supervised writer', 'ig-active')],
      [],
      order.map(([win, lose]) =>
        h('div.ig-pair', { 'data-pair': [win, lose].sort().join('-') }, h('b', labels[win]), h('span', 'beats →'), h('b', labels[lose])),
      ),
      [
        tile('Scorer learns from comparison pairs', 'Reward model'),
        tile('Fresh reply goes through the scorer', '“The cat snoozes.” → score', 'ig-active'),
      ],
      [
        h(
          'div.ig-writer-shift',
          h('small', 'Fixed scorer and reference'),
          h('b', 'Writer becomes more likely to say “The cat snoozes.”'),
          h('small', 'Illustration · give a reply with a positive score a larger share'),
          h('div.ig-chance', h('i'), h('span', { title: 'Old chance' })),
          h('small.depth-closer', 'Old chance 40% → new chance 60%'),
          h('small.depth-closer', 'PPO-ptx also uses extra pretraining text.'),
        ),
      ],
    ];
    const closer = [
      'Demonstration data → model',
      'Candidate answers → ranked data',
      'Ranked data → paired data',
      'Paired data → scorer → new score',
      'Fixed models → writer update',
    ][i];
    const notation = [
      'SFT means supervised fine-tuning. It updates the writer using demonstrations.',
      'Each letter names one candidate. The human decides their order.',
      `Each answer meets two others. Count each pair once: 3 × 2 ÷ 2 = ${order.length}.`,
      `For an example scorer, ${labels[order[0][0]]} scores 2 and ${labels[order[0][1]]} scores 1.
      Gap 2 − 1 = 1 → e¹ ÷ (1 + e¹) ≈ ${pct(comparison(2, 1).chance)} chance of the preferred reply in the scorer’s comparison model.`,
      'PPO means proximal policy optimisation. It updates the writer. PPO-ptx adds a pretraining update.',
    ][i];
    choices.hidden = i !== 1 && i !== 2;
    set(
      scene,
      h('b.ig-prompt', 'Describe the sleeping cat in exactly three words.'),
      i > 0 && i < 4 ? h('div.ig-slips', slips) : null,
      h('div.ig-route', scenes[i]),
      i < 3 ? h('div.depth-closer.ig-key', closer) : null,
      h('div.depth-full.ig-note', notation),
    );
    if (moving) {
      for (const slip of slips) {
        const prior = previous.get(slip.dataset.reply);
        const target = slip.getBoundingClientRect();
        if (prior)
          UI.tween(host, 380, (t) => {
            slip.style.translate = `${(prior.left - target.left) * (1 - t)}px ${(prior.top - target.top) * (1 - t)}px`;
          });
        for (const dot of slip.querySelectorAll<HTMLElement>('.ig-wins i')) {
          const source =
            previousDots.get(dot.dataset.win) ?? scene.querySelector(`[data-pair="${dot.dataset.win}"] b`)?.getBoundingClientRect();
          if (!source) continue;
          const at = dot.getBoundingClientRect();
          UI.tween(host, 450, (t) => {
            dot.style.translate = `${(source.left + source.width / 2 - at.left) * (1 - t)}px ${(source.top - at.top) * (1 - t)}px`;
          });
        }
      }
      const chance = scene.querySelector<HTMLElement>('.ig-chance i');
      if (chance)
        UI.tween(host, 420, (t) => {
          chance.style.width = `${40 + 20 * t}%`;
        });
    }
    const story = [
      'An example shows the writer what a good reply looks like.',
      'Swap answers to give your own ranking. This local choice trains no model.',
      `The left reply wins each comparison.`,
      'The scorer can read a fresh reply.',
      'The writer uses scorer feedback and pays for drift.',
    ][i];
    f.say({
      idea: story,
      closer: i === 2 ? 'Each answer appears in two pairs, once for each rival.' : story,
      full: i === 4 ? 'The scorer and reference stay fixed.' : story,
    });
  }
  f.body.append(choices, steps.bar);
  f.side.append(scene);
  steps.start();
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
        'Run the growth table backwards',
        fmt(c.log),
        'growth',
        [['Winner’s share', c.chance]],
        'Find the growth input that lands on the winner’s share. A share below one needs a negative input.',
        `ln(p) means the power of e that gives p. For p ≈ ${chanceDigits(c.chance)}, ln(p) ≈ ${fmt(c.log)}.`,
      ),
      row(
        'Reverse the sign',
        `${fmt(c.loss)} cost`,
        'subtract',
        [
          ['Start', 0],
          ['Backward growth', c.log],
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
  const f = UI.fig(host, { do: 'Change the GPT-3 baseline.', tag: 'Published results' });
  const scene = h('div');
  let selected = 0;
  const draw = (): void => {
    const current = results[selected];
    const gap = results[0].score - results[1].score;
    const row = (item: (typeof results)[number], cls: string): HTMLElement =>
      h(
        'div.ig-result',
        { class: 'ig-result ' + cls },
        h('span', item.baseline),
        h(
          'div.ig-ruler',
          h('i', { style: { width: item.score + '%' } }),
          h('b.depth-closer.ig-whisker', {
            style: { left: item.score - item.error + '%', width: 2 * item.error + '%' },
            'aria-hidden': 'true',
          }),
        ),
        h('b', `${item.score}%`),
        h('small.depth-closer', `${item.setup} · ±${item.error} points`),
      );
    set(
      scene,
      h('b', '175B InstructGPT preferred'),
      row(current, 'ig-chosen'),
      row(results[1 - selected], 'depth-closer'),
      h('div.ig-ticks', h('span', '0%'), h('span', '100%')),
      h('div.depth-full.ig-ticks.ig-gap', h('span', { style: { width: gap + '%', 'margin-left': results[1].score + '%' } })),
      h('div.depth-full.ig-note', `${results[0].score} − ${results[1].score} = ${gap} percentage points between estimates.`),
    );
    f.say({
      idea: `Labellers preferred InstructGPT in ${current.score}% of these comparisons.`,
      closer: `The paper reports ±${current.error} percentage points for this estimate.`,
      full: 'The bracket compares the two point estimates on the same 0–100% scale.',
    });
  };
  f.body.append(
    UI.seg(
      [
        [0, 'Plain GPT-3'],
        [1, 'Few-shot GPT-3'],
      ],
      0,
      (v) => {
        selected = v;
        draw();
      },
      { label: 'GPT-3 baseline' },
    ),
  );
  f.side.append(scene);
  draw();
}

function drift(host: HTMLElement): void {
  const f = UI.fig(host, { do: 'Move the writer’s chances.', tag: 'Real maths' });
  const scene = h('div');
  let share = 0.75;
  let beta = 1;
  let mix = false;
  const steps = walk(12, draw);
  const shareSlider = UI.slider({
    label: 'Writer’s chance of A',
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
    { label: 'Writer training objective' },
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
        'Compare each writer chance with the fixed reference’s half share.',
        `Ratio = p ÷ q. Writer chance p is ${o.chances.map(fmt).join(' or ')}. Reference q is 0.5 for each.`,
      ),
      row(
        'Run the growth table backwards',
        o.logs.map(fmt).join(' and '),
        'growth',
        per(o.ratios),
        'Find the growth input for each ratio. Less than one gives a negative result.',
        `ln reverses e’s growth. ln(${fmt(o.ratios[0])}) and ln(${fmt(o.ratios[1])}).`,
      ),
      row(
        'Take each writer’s share',
        o.weightedLogs.map(fmt).join(' and '),
        'weight',
        per(o.logs),
        'Each outcome’s log counts in proportion to how often the writer picks it.',
        `p × ln(p ÷ q) = ${fmt(o.chances[0])} × (${fmt(o.logs[0])}) for A, ${fmt(o.chances[1])} × (${fmt(o.logs[1])}) for B.`,
      ),
      row(
        'Add the weighted log values',
        `${fmt(o.drift)} average drift`,
        'add',
        per(o.weightedLogs),
        'Individual contributions can be negative. Their sum is at least zero and vanishes when the chances agree.',
        'This average log ratio is the KL divergence from the fixed reference.',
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
        'E[r] means the reward averaged over answers drawn from the writer.',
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
        'The writer gives this piece chance 0.5.',
      ),
      row(
        'Read its growth input',
        fmt(o.pretrainLog),
        'growth',
        [['Pretraining chance', 0.5]],
        'Go backwards in the growth table from one half.',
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
        'The writer aims to make this total larger. The optional branch rewards assigning more chance to the old text.',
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
    f.say({
      idea: moves[i].caption,
      closer: i < 8 ? 'Fixed reference · 50% A, 50% B.' : 'The pretraining text is a separate example.',
      full:
        i < 8
          ? 'These are two possible answers, each one token long.'
          : 'The extra branch changes the objective when its weight is positive.',
    });
  }
  f.body.append(h('div.ig-controls', shareSlider.el, betaSlider.el), branch, steps.bar);
  f.side.append(scene);
  steps.start();
}

export default defineVisuals({
  'ig-route': route,
  'ig-loss': loss,
  'ig-results': evidence,
  'ig-drift': drift,
});
