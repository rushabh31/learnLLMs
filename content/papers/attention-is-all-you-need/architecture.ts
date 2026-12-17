import { h, s, set, UI } from '@/ui';
import type { Visual } from '@/visuals/define';
import { bridge, english, german, heads, keysFor, logits, prefix, softmax, vocab } from './architecture-data';
import './architecture.css';

const stages = [
  [
    'Read three words',
    'Each word opens its own row of numbers.',
    'The word selects an address in a shared lookup table.',
    'The model scales each lookup entry by √512. These marks show a short excerpt.',
  ],
  [
    'Add word order',
    'Add a different position stamp to each word’s row.',
    'Switch the stamps off to compare each excerpt with the sum.',
    'One coordinate of the cat row adds sin(1) to its scaled lookup.',
  ],
  [
    'Who sleeps?',
    'The “sleeps” row draws hints from all three words. Try the other head.',
    'A thicker path carries a larger share. Every position collects its own blend in parallel.',
    'These values show one feature in one head. Join eight 64-wide outputs and project to 512.',
  ],
  [
    'Keep the original too',
    'Add the row before and after attention. Then centre and rescale the sum.',
    'The shortcut preserves a path around attention.',
    'A separate two-feature example divides by spread 1. It omits epsilon and learned scale and shift.',
  ],
  [
    'Work on each word',
    'Each row widens, replaces negatives with zero, then narrows again. The reader keeps the finished rows as memory.',
    'The same network works on each word. Add and normalise again. After six layers the three rows become memory.',
    'Each layer widens 512 → 2048 → 512 with ReLU. The sixth layer leaves three English rows in memory.',
  ],
  [
    'Start the German line',
    'The first pass turns start into “Die”. Put “Die” beside start to work on the next word.',
    'Lookup and position stamps give the writer two input rows.',
    'Each input row holds 512 values. We’ll slow down this second pass.',
  ],
  [
    'What can Die see?',
    'While writing, “Die” can see start and itself. Training masks later words.',
    'In training, each input row predicts the next word, one position to the right.',
    'Mask future scores to −∞ for zero share. Add and normalise.',
  ],
  [
    'Look back at English',
    '“Die” asks the English memory for clues. The thickest line brings the biggest clue, from “cat”.',
    'The writer can read all three rows in memory. Here “cat” contributes 75% of the mix.',
    'Q comes from the writer, K and V from the reader. Add and normalise around each of the three sublayers, finishing with feed-forward. Repeat six layers.',
  ],
  [
    'Which word comes next?',
    '“Katze” wins this tiny choice. The paper used beam search.',
    'The three chances divide one whole for this toy vocabulary.',
    'Exponentiate the scores to get weights, then divide the largest weight by their sum.',
  ],
  [
    'Write it and repeat',
    'Move each chosen word into the blank and open a fresh slot.',
    'The writer’s prefix grows while the three English rows stay fixed.',
    'The causal mask grows with each new input.',
  ],
] as const;

const positions = [46, 138, 230];
const raw = [0.03, 0.02, -0.01];
const scale = Math.sqrt(512);
const samples = raw.map((value, i) => [value * scale, 0.5 + i / 4, -0.5 - i / 4, 0.35]);
const values = [0, 8, 4];
const stored = [
  [0.6, -0.8, 0.9, 0.3],
  [0.9, 0.55, -0.4, 0.7],
  [-0.4, 0.8, 0.65, -0.6],
];
const label = (x: number, y: number, word: string, cls = '') => s('text', { x, y, class: cls }, word);
const detail = (level: 'closer' | 'full', x: number, y: number, text: string) => label(x, y, text, `depth-${level} arch-note`);
const group = (...kids: Parameters<typeof set>[1][]) => s('g', {}, ...kids);
const edge = (d: string, weight = 2, cls = '', delay = 0) =>
  s('path', { d, class: `arch-flow ${cls}`, 'stroke-width': weight, 'data-delay': delay });
const box = (x: number, y: number, text: string, width = 66, cls = '') =>
  group(s('rect', { x: x - width / 2, y: y - 20, width, height: 28, rx: 9, class: `arch-box ${cls}` }), label(x, y, text, 'arch-word'));
const strip = (x: number, y: number, entries: readonly number[], cls = '') =>
  s(
    'g',
    { class: `arch-strip ${cls}` },
    s('rect', { x: x - 31, y: y - 10, width: 62, height: 20, rx: 10, class: 'arch-track' }),
    entries.map((value, i) =>
      s('rect', {
        x: x - 22 + 12 * i,
        y: y - 7,
        width: 8,
        height: 14,
        rx: 2,
        class: value < 0 ? 'arch-negative' : 'arch-positive',
        opacity: 0.38 + Math.min(1, Math.abs(value)) * 0.6,
      }),
    ),
  );

export const architecture: Visual = (host) => {
  const f = UI.fig(host, { tag: 'sketch', do: 'The cat sleeps → Die ___' });
  host.classList.add('arch');
  const journey = h('div.arch-journey', { role: 'group', 'aria-label': 'Translation overview' });
  const source = h('div.arch-source');
  const stageSvg = s('svg', { class: 'arch-stage', viewBox: '0 0 276 160', role: 'img' });
  const chooser = h(
    'select',
    { 'aria-label': 'Translation stage' },
    stages.map(([title], i) => h('option', { value: i }, `${i + 1}. ${title}`)),
  );
  const stageControl = h('div.arch-picker', chooser);
  const local = h('div.arch-local');
  let stage = 0;
  let token = 1;
  let stamps = true;
  let head = 0;
  let training = false;
  let written = 1;
  let justWrote = false;
  let player: ReturnType<typeof UI.loop> | undefined;
  let animation: ReturnType<typeof UI.tween> | undefined;
  let deadline = 0;

  const pauseWhenHidden = (): void => {
    if (document.hidden) pause();
  };
  const pause = (): void => {
    player?.stop();
    document.removeEventListener('visibilitychange', pauseWhenHidden);
    play.textContent = 'Play';
    play.setAttribute('aria-label', 'Play translation');
  };
  const move = (next: number): void => {
    pause();
    change(next);
  };
  const play = UI.btn('Play', () => {
    if (player?.on) return pause();
    if (stage === 9 && written === 4) {
      written = 1;
      change(0);
    }
    deadline = performance.now() + 1800;
    play.textContent = 'Pause';
    play.removeAttribute('aria-label');
    player = UI.loop(host, () => {
      if (document.hidden || !UI.motion()) {
        pause();
        return false;
      }
      if (performance.now() < deadline) return;
      if (stage < 9) change(stage + 1);
      else if (written < 4) {
        written++;
        justWrote = true;
        draw();
      } else {
        pause();
        return false;
      }
      deadline = performance.now() + 2400;
    });
    player.stopped = pause;
    document.addEventListener('visibilitychange', pauseWhenHidden);
  });
  play.setAttribute('aria-label', 'Play translation');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const reflectMotion = (): void => {
    play.hidden = preference.matches;
    if (play.hidden) {
      pause();
      animation?.stop();
      draw();
    }
  };
  play.hidden = preference.matches;
  preference.addEventListener('change', reflectMotion);
  const back = UI.btn('Back', () => move(stage - 1));
  back.setAttribute('aria-label', 'Back one stage');
  const next = UI.btn('Next', () => move(stage + 1));
  next.setAttribute('aria-label', 'Next stage');
  const reset = UI.btn('Restart', () => {
    pause();
    token = 1;
    stamps = true;
    head = 0;
    training = false;
    written = 1;
    change(0);
  });
  chooser.onchange = () => move(Number(chooser.value));
  const change = (i: number): void => {
    stage = UI.clamp(i, 0, stages.length - 1);
    draw();
  };
  const toggle = (button: HTMLButtonElement, on: boolean): HTMLButtonElement => {
    button.setAttribute('aria-pressed', String(on));
    return button;
  };
  const controls = [
    english.map((word, i) =>
      toggle(
        UI.btn(word, () => {
          pause();
          token = i;
          draw();
        }),
        i === token,
      ),
    ),
    [
      toggle(
        UI.btn('Position stamps', () => {
          pause();
          stamps = !stamps;
          draw();
        }),
        stamps,
      ),
    ],
    [0, 1].map((i) =>
      toggle(
        UI.btn(`Head ${i + 1}`, () => {
          pause();
          head = i;
          draw();
        }),
        i === head,
      ),
    ),
    [],
    [],
    [],
    [
      toggle(
        UI.btn('Training view', () => {
          pause();
          training = !training;
          draw();
        }),
        training,
      ),
    ],
    [],
    [],
    [
      UI.btn('Write next', () => {
        if (written === 4) {
          written = 1;
          return move(0);
        }
        pause();
        written++;
        justWrote = true;
        draw();
      }),
    ],
  ];
  const positioned = (index: number): number[] =>
    samples[index].map((value, i) => {
      const angle = index / 10000 ** ((2 * Math.floor(i / 2)) / 512);
      return value + (i % 2 === 0 ? Math.sin(angle) : Math.cos(angle));
    });

  // Chromium can report visible text ranges inside a hidden SVG group. Give each
  // painted element its own depth so visibility matches what the reader sees.
  const operandLabel = (level: 'closer' | 'full', x: number, y: number, text: string) => [
    s('rect', { x: x - 26, y: y - 12, width: 52, height: 15, rx: 4, class: `arch-label-paper depth-${level}` }),
    label(x, y, text, `depth-${level}`),
  ];
  const tributaries = (shares: readonly number[], destination: number, y: number, cross = false): UIChild => [
    cross ? edge('M122 94 C78 64 23 67 16 36 C14 26 30 21 46 20', 1.5, 'arch-question') : null,
    positions.map((x, i) =>
      edge(
        `M${x} 20 C${x} 62 ${destination + (i - 1) * 16} 55 ${destination + (i - 1) * 14} ${y}`,
        1 + shares[i] / 10,
        `arch-branch branch-${i}`,
        cross ? 0.28 : 0,
      ),
    ),
    positions.map((x, i) => operandLabel('closer', x, 39, `${shares[i]}%`)),
    positions.map((x, i) => operandLabel('full', x, 56, `value ${values[i]}`)),
  ];

  const blend = (shares: readonly number[]): string => {
    const result = shares.reduce((sum, share, i) => sum + (share * values[i]) / 100, 0);
    return `${shares.map((share, i) => `${(share / 100).toFixed(2)}×${values[i]}`).join(' + ')} = ${result.toFixed(1)}`;
  };

  const output = (): UIChild => {
    if (written === 4) return label(138, 128, 'Die Katze schläft', 'arch-result');
    const current = german.slice(0, written);
    const target = [0, 139, 225, 226][written];
    return [
      label(138, 68, written === 3 ? 'stop' : german[written], 'arch-word arch-candidate'),
      written < 3 ? edge(`M138 74 Q138 98 ${target} 101`, 3) : null,
      current.map((word, i) => label([55, 139, 225][i], 126, word, i === written - 1 ? 'arch-result arch-written' : 'arch-result')),
      written < 3 ? s('line', { x1: target - 27, x2: target + 27, y1: 129, y2: 129, class: 'arch-blank' }) : null,
    ];
  };

  const diagram = (): UIChild => {
    const reader = stage < 2 ? samples : stage < 5 ? positions.map((_, i) => positioned(i)) : stored;
    const sourceRows = positions.map((x, i) => strip(x, 10, reader[i], stage >= 5 ? 'arch-stored' : ''));
    let operation: UIChild;
    switch (stage) {
      case 0:
        operation = [
          edge(`M${positions[token]} 20 C${positions[token]} 50 138 48 138 76`, 4, `branch-${token}`),
          group(strip(138, 86, samples[token]), label(138, 114, `${english[token]} lookup`, 'arch-word')),
          detail('closer', 138, 134, `Table address ${token + 1} · sample of 512`),
          detail('full', 138, 153, `${raw[token]} × √512 ≈ ${samples[token][0].toFixed(3)}`),
        ];
        break;
      case 1:
        operation = [
          positions.map((x, i) => [
            edge(`M${x} 20 V${stamps ? 55 : 94}`, 2, `branch-${i}`),
            stamps ? edge(`M${x} 72 V94`, 2, `branch-${i}`, 0.32) : null,
            stamps ? label(x, 68, '≈ +', 'arch-word arch-stamp') : null,
            group(strip(x, 104, stamps ? positioned(i) : samples[i])),
            detail('closer', x, 130, `Position ${i}`),
          ]),
          detail('full', 138, 152, stamps ? '0.453 + sin(1) ≈ 1.294' : '0.453 + 0 = 0.453'),
        ];
        break;
      case 2: {
        const shares = heads[head][2];
        operation = [
          tributaries(shares, 230, 84),
          group(strip(230, 94, [shares[0] / 100, shares[1] / 100, -shares[2] / 100, 0.7])),
          label(225, 123, 'sleeps, updated', 'arch-word'),
          s(
            'g',
            { class: 'depth-closer' },
            shares.map((share, i) =>
              s('rect', {
                x: 16 + shares.slice(0, i).reduce((a, b) => a + b, 0),
                y: 93,
                width: share,
                height: 9,
                class: `arch-share branch-${i}`,
              }),
            ),
          ),
          detail('full', 138, 151, blend(shares)),
        ];
        break;
      }
      case 3:
        operation = [
          edge('M230 20 C230 47 82 24 82 53', 2),
          edge('M230 20 C230 51 215 92 153 92', 3, 'branch-1'),
          box(82, 74, 'Attention', 96),
          edge('M82 82 Q90 92 123 92', 2),
          label(138, 97, '+', 'arch-word'),
          edge('M138 104 V115', 3),
          group(box(138, 136, 'Normalise', 106, 'arch-highlight')),
          detail('closer', 70, 113, '[1, 1]'),
          detail('closer', 206, 83, '[1, 3]'),
          detail('full', 138, 156, '[2, 4] − 3 → [−1, 1]'),
        ];
        break;
      case 4:
        operation = [
          positions.map((x, i) => [
            edge(`M${x} 20 V42`, 2),
            s('path', {
              d: `M${x - 11} 42 L${x - 33} 64 V78 L${x - 11} 101 H${x + 11} L${x + 33} 78 V64 L${x + 11} 42 Z`,
              class: 'arch-lane',
            }),
            label(x, 76, 'ReLU', 'arch-word'),
            edge(`M${x} 101 V107`, 2, '', 0.35),
            group(strip(x, 117, stored[i], 'arch-stored')),
          ]),
          detail('closer', 51, 148, '● ● ● ● ● ●'),
          detail('closer', 131, 148, 'six layers'),
          detail('full', 223, 148, '−2 → 0, 3 → 3'),
        ];
        break;
      case 5:
        operation = [
          box(138, 51, 'start', 62),
          edge('M138 59 V83', 3),
          group(box(138, 106, 'Die', 58, 'arch-highlight')),
          label(55, 105, 'start'),
          s('line', { x1: 201, x2: 253, y1: 109, y2: 109, class: 'arch-blank' }),
          detail('closer', 55, 129, 'Position 0'),
          detail('closer', 138, 129, 'Position 1'),
          detail('full', 138, 153, 'Two 512-value inputs'),
        ];
        break;
      case 6: {
        const input = prefix(training ? 3 : 1);
        operation = [
          input.map((word, i) => box(39 + i * 66, 51, word, 60, i > 1 ? 'arch-future' : '')),
          edge('M39 59 Q39 89 90 93', 2),
          edge('M105 59 V91', 3, 'branch-1'),
          training ? [edge('M156 32 l29 28 M222 32 l29 28', 1.5, 'arch-question')] : null,
          group(box(105, 115, 'Die', 60, 'arch-highlight')),
          label(178, 115, '→ Katze', 'arch-word'),
          detail('closer', 138, 142, training ? 'Inputs shift one place before targets' : 'Allowed keys are start and Die'),
          input.map((_, r) =>
            keysFor(r, input.length).map((allowed, c) =>
              s('rect', {
                x: 224 + c * 9,
                y: 59 + r * 9,
                width: 7,
                height: 7,
                class: `depth-full ${allowed ? 'arch-allowed' : 'arch-blocked'}${r === 1 ? ' arch-mask-current' : ''}`,
              }),
            ),
          ),
        ];
        break;
      }
      case 7:
        operation = [
          tributaries(bridge, 138, 94, true),
          group(box(138, 116, 'Die', 66, 'arch-highlight')),
          detail('closer', 215, 115, 'English → Die'),
          detail('full', 57, 115, 'Q → K, V'),
          detail('full', 138, 152, blend(bridge)),
        ];
        break;
      case 8:
        operation = [
          label(138, 38, 'From the Die row', 'arch-note'),
          edge('M138 44 V55'),
          vocab.map((word, i) => {
            const share = Math.round(100 * softmax(logits)[i]);
            const y = 72 + i * 24;
            return [
              label(43, y, word, i ? '' : 'arch-winner'),
              s('rect', { x: 81, y: y - 11, width: 110, height: 11, rx: 5, class: 'arch-track' }),
              s('rect', { x: 81, y: y - 11, width: share * 1.1, height: 11, rx: 5, class: i ? 'arch-fill' : 'arch-fill arch-win-fill' }),
              i === 0 ? label(221, y, '70%', 'arch-winner') : detail('closer', 221, y, `${share}%`),
            ];
          }),
          detail('full', 138, 151, 'ln 7 → 7   ·   7 ÷ (7 + 2 + 1) = 0.70'),
        ];
        break;
      default: {
        const n = prefix(written).length;
        operation = [
          output(),
          detail('closer', 129, 151, `${n} writer inputs${written === 4 ? ' · stop' : ''}`),
          Array.from({ length: n }, (_, row) =>
            keysFor(row, n).map((allowed, col) =>
              s('rect', {
                x: 230 + col * 8,
                y: 62 + row * 8,
                width: 6,
                height: 6,
                class: `depth-full ${allowed ? 'arch-allowed' : 'arch-blocked'}`,
              }),
            ),
          ),
        ];
      }
    }
    return [sourceRows, operation];
  };

  const draw = (): void => {
    const writing = justWrote;
    justWrote = false;
    animation?.stop();
    const choices = stage === 0 ? [] : controls[stage];
    controls[0].forEach((button, i) => toggle(button, i === token));
    toggle(controls[1][0], stamps);
    controls[2].forEach((button, i) => toggle(button, i === head));
    toggle(controls[6][0], training);
    controls[9][0].textContent = written === 4 ? 'Replay translation' : 'Write next';
    local.hidden = !choices.length;
    if (local.firstChild !== choices[0] || local.childElementCount !== choices.length) set(local, choices);

    const nextSource = stage === 0 ? 'interactive' : 'static';
    if (source.dataset.mode !== nextSource) {
      source.dataset.mode = nextSource;
      set(source, stage === 0 ? controls[0] : english.map((word, i) => h('span', { lang: 'en', 'data-lane': i }, word)));
    }
    const phase = stage < 4 ? 0 : stage === 4 || stage === 7 ? 1 : 2;
    set(
      journey,
      ['Read', 'Memory', 'Write'].map((name, i) => [
        i > 0 ? h('span.arch-divider', { 'aria-hidden': 'true' }, '→') : null,
        h('span', { cls: i === 1 ? 'arch-memory' : null, 'aria-current': i === phase ? 'step' : null }, name),
      ]),
      h('span.arch-repeat', { role: 'img', 'aria-label': 'Repeat writing until stop' }, '↻'),
    );
    stageSvg.setAttribute('aria-label', `${stages[stage][0]}. ${stages[stage][1]}`);
    host.dataset.stage = String(stage + 1);
    chooser.value = String(stage);
    back.disabled = stage === 0;
    next.disabled = stage === stages.length - 1;
    set(stageSvg, diagram());

    const [, idea, closer, full] = stages[stage];
    const fullCopy = stage === 1 && !stamps ? 'With stamps off, the cat row adds zero to its scaled lookup.' : full;
    const waveStep = host.closest('.view')?.querySelector('[data-fig="aiayn-waves"]')?.closest<HTMLElement>('[data-step]')?.dataset.step;
    const link = stage === 1 && waveStep ? ` <a href="#${waveStep}">Explore the waves</a>.` : '';
    f.say(
      written === 4 && stage === 9
        ? {
            idea: 'The English rows stayed in place as the writer finished the sentence.',
            closer: 'The writer checked the same English rows on every pass.',
            full: 'The mask grew with the prefix. The fourth choice was stop.',
          }
        : { idea: idea + link, closer: closer + link, full: fullCopy + link },
    );

    if (!UI.active(host) || !UI.motion()) return;
    const paths = [
      ...stageSvg.querySelectorAll<SVGPathElement>('.arch-flow:not(.arch-question), .arch-flow.arch-question[data-delay="0"]'),
    ];
    const movers = paths.map((path) => {
      const length = path.getTotalLength();
      const particle = s('circle', { r: 3.5, class: 'arch-particle', 'aria-hidden': 'true' });
      path.after(particle);
      return { path, length, particle, delay: Number(path.dataset.delay) };
    });
    const bars = stageSvg.querySelectorAll<SVGRectElement>('.arch-fill');
    const word = writing ? stageSvg.querySelector<SVGTextElement>('.arch-written') : null;
    const writtenX = Number(word?.getAttribute('x'));
    const incoming = writing ? stageSvg.querySelector<SVGTextElement>('.arch-candidate') : null;
    const paint = (t: number): void => {
      if (word) {
        const travel = 1 - UI.clamp(t / 0.72, 0, 1);
        word.setAttribute('transform', `translate(${(138 - writtenX) * travel} ${-58 * travel})`);
      }
      if (incoming) incoming.style.opacity = String(UI.clamp((t - 0.67) / 0.33, 0, 1));
      for (const { path, length, particle, delay } of movers) {
        const progress = UI.clamp((t - delay) / (0.82 - delay), 0, 1);
        path.style.opacity = String(0.25 + 0.75 * progress);
        const point = path.getPointAtLength(length * progress);
        particle.setAttribute('cx', String(point.x));
        particle.setAttribute('cy', String(point.y));
        particle.style.opacity = progress > 0 && progress < 1 ? '1' : '0';
      }
      bars.forEach((bar) => {
        bar.style.transform = `scaleX(${UI.clamp((t - 0.36) / 0.52, 0, 1)})`;
      });
    };
    paint(0);
    animation = UI.tween(host, 900, paint, () => movers.forEach(({ particle }) => particle.remove()));
  };

  controls[0].forEach((button, i) => {
    button.dataset.lane = String(i);
  });
  f.body.append(stageControl, h('div.arch-controls', back, play, next, reset), local);
  f.side.append(journey, source, stageSvg);
  f.el
    .querySelector('.live')
    ?.setAttribute('title', 'Whole words and invented scores. Vaswani et al. (2017), §§3.1–3.5 and Table 3 (base).');
  draw();
};

type UIChild = Parameters<typeof set>[1];
