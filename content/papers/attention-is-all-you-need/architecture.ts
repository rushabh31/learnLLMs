import { h, s, set, UI } from '@/ui';
import type { Visual } from '@/visuals/define';
import { bridge, english, german, heads, keysFor, logits, prefix, softmax, vocab } from './architecture-data';
import './architecture.css';

const stages = [
  [
    'Look up the words',
    'Each English word starts with its own row of numbers.',
    'Each word ID selects a row from the same embedding table.',
    'The base model scales each 512-value lookup row by √512.',
  ],
  [
    'Give each a place',
    'Add a position stamp to each word’s row. Try turning the stamps off.',
    'Positions 0, 1 and 2 have different sine and cosine stamps.',
    'The first coordinate adds sin(position) to the scaled lookup.',
  ],
  [
    'Let words read together',
    'The “sleeps” row takes a share of the values from every word, including itself. Try the other head.',
    'Each row in the example 3 × 3 attention grid adds to 100%.',
    'Eight 64-wide heads blend values. Join their results and project back to 512.',
  ],
  [
    'Keep a path around attention',
    'Add the original row to the attention result, then centre and rescale it.',
    'The shortcut is a residual connection. The rescaling is layer normalisation.',
    'The original design applies LayerNorm(x + Sublayer(x)) across the features of each token.',
  ],
  [
    'Work on each word separately',
    'Each row widens, drops negative values to zero and shrinks. Six layers leave three rows for the writer.',
    'A single feed-forward network in each layer works on every position separately.',
    'Each layer has its own parameters. The feed-forward path is 512 → 2048 → 512 with ReLU.',
  ],
  [
    'Start writing',
    'The start symbol goes in. The first pass gives “Die”. We’ll slow down the pass for the next word.',
    'Feed “Die” back beside start. Both tokens get an embedding and a position stamp.',
    'The two available target positions each enter the decoder with a 512-value row.',
  ],
  [
    'Hide later answers',
    'While writing, only start and “Die” are present. Training shows more words but masks later ones in each row.',
    'The “Die” row can use start and itself to predict “Katze”.',
    'Set future scores to −∞ before softmax so they get zero share. Then add the shortcut and normalise.',
  ],
  [
    'Consult the English sentence',
    '“Die” asks each English row for information. “cat” supplies the largest share in this example.',
    'Both writer positions can read all three English rows. The reader’s memory stays fixed.',
    'Q comes from the decoder. K and V come from the encoder. Each head has a 2 × 3 score grid.',
  ],
  [
    'Choose one word',
    'Three possible words share the chances. This illustration takes the highest one. The paper used beam search.',
    'The three chances add to 100% of this miniature vocabulary.',
    'Subtract ln 7 from each score before exponentiating. Katze gets 1 ÷ (1 + 2/7 + 1/7) = 0.70.',
  ],
  [
    'Feed the choice back',
    'Feed the chosen word back to make the next guess.',
    'The prefix grows. The English memory stays fixed.',
    'Each added word grows the mask. The fourth choice is stop.',
  ],
] as const;

const label = (x: number, y: number, word: string) => s('text', { x, y }, word);
const route = (d: string, weight = 1.5) => s('path', { d, class: 'arch-flow', 'stroke-width': weight, pathLength: 1 });
const box = (x: number, y: number, word: string, picked = false, width = 58) =>
  s(
    'g',
    {},
    s('rect', { x: x - width / 2, y: y - 15, width, height: 22, rx: 5, class: picked ? 'arch-mark' : 'arch-cell' }),
    label(x, y, word),
  );

const samples = [
  [3, -4, 7, -2],
  [-5, 3, 4, 8],
  [4, 7, -6, -3],
];
const strip = (x: number, y: number, values: readonly number[], motion = false, ellipsis = true) =>
  s(
    'g',
    { class: motion ? 'arch-arrive' : null },
    s('line', { x1: x - 23, x2: x + 24, y1: y, y2: y, class: 'arch-axis' }),
    values.map((v, i) =>
      s('rect', { x: x - 20 + i * 10, y: v < 0 ? y : y - v, width: 5, height: Math.abs(v), rx: 1, class: v < 0 ? 'arch-neg' : 'arch-bar' }),
    ),
    ellipsis ? label(x + 29, y + 3, '…') : null,
  );

const norm = (y: number, operation: string, x = 160) =>
  s(
    'g',
    {},
    route(`M${x - 108} ${y - 5} h18 m0 0 q0 -21 16 -21 h104 q15 0 15 21 M${x + 31} ${y - 5} h12 m14 0 h12`),
    box(x - 27, y, operation, false, 116),
    label(x + 50, y, '+'),
    box(x + 92, y, 'Norm', false, 44),
  );

const ticks = (y: number, noun: string) =>
  s(
    'g',
    {},
    label(50, y, noun),
    route(`M99 ${y - 4} H282`),
    Array.from({ length: 6 }, (_, i) => box(115 + i * 32, y, String(i + 1), i === 5, 21)),
  );

const matrix = (x: number, y: number, rows: string[][], activeRow: number, blocked = false, dx = 39) =>
  s(
    'g',
    {},
    rows.map((row, r) =>
      row.map((value, c) => {
        const px = x + c * dx;
        const py = y + r * 25;
        return s(
          'g',
          {},
          box(px, py, value, r === activeRow && (!blocked || c <= r), dx - 3),
          blocked && c > r ? route(`M${px - 9} ${py + 3} l18 -14`) : null,
        );
      }),
    ),
  );

export const architecture: Visual = (host) => {
  const f = UI.fig(host, { tag: 'sketch', do: 'Follow one translation through the Transformer', cols: 'minmax(0, 2fr) minmax(0, 3fr)' });
  host.classList.add('arch');
  const map = h('div.arch-map', { 'aria-label': 'Translation overview' });
  const stageSvg = s('svg', { class: 'arch-stage', viewBox: '0 0 320 146', role: 'img' });
  const chooser = h(
    'select',
    { 'aria-label': 'Translation stage' },
    stages.map(([title], i) => h('option', { value: i }, `${i + 1}. ${title}`)),
  );
  const count = h('span.note');
  const stageControl = h('label.arch-picker', count, chooser);
  const local = h('div.arch-local');
  let stage = 0;
  let token = 1;
  let stamps = true;
  let head = 0;
  let training = false;
  let written = 1;
  let player: ReturnType<typeof UI.loop> | undefined;
  let animation: ReturnType<typeof UI.tween> | undefined;
  let deadline = 0;

  const pauseWhenHidden = (): void => {
    if (document.hidden) pause();
  };
  const pause = (): void => {
    player?.stop();
    document.removeEventListener('visibilitychange', pauseWhenHidden);
    play.textContent = 'Play translation';
  };
  const move = (next: number): void => {
    pause();
    change(next);
  };
  const play = UI.btn('Play translation', () => {
    if (player?.on) return pause();
    if (stage === 9 && written === 4) {
      written = 1;
      change(0);
    }
    deadline = performance.now() + 1800;
    play.textContent = 'Pause';
    player = UI.loop(host, () => {
      if (document.hidden || !UI.motion()) {
        pause();
        return false;
      }
      if (performance.now() < deadline) return;
      if (stage < 9) change(stage + 1);
      else if (written < 4) {
        written++;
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
        draw();
      }),
    ],
  ];
  const x = (i: number): number => 66 + i * 94;
  const diagram = (): UIChild => {
    switch (stage) {
      case 0:
        return [
          label(160, 15, 'One lookup row for each word'),
          english.map((word, i) =>
            s(
              'g',
              {},
              box(x(i), 47, word, i === token),
              route(`M${x(i)} 53 v27 l-4 -4 m4 4 l4 -4`),
              strip(x(i), 96, samples[i], true),
              s('g', { class: 'depth-closer' }, label(x(i), 119, `Word ID ${i + 1}`)),
              s('g', { class: 'depth-full' }, label(x(i), 138, '512 values')),
            ),
          ),
        ];
      case 1:
        return english.map((word, i) => {
          const stamp = stamps ? Math.sin(i) : 0;
          const lookup = samples[i][0];
          return s(
            'g',
            {},
            box(x(i), 20, word),
            strip(x(i), 41, samples[i]),
            route(`M${x(i)} 49 v11 m-5 0 h10 m-5 0 v15`),
            stamps ? s('path', { class: 'arch-arrive arch-wave', d: `M${x(i) - 30} 64 q8 ${-6 - i * 6} 15 0 t15 0 t15 0 t15 0` }) : null,
            strip(
              x(i),
              91,
              samples[i].map((v, j) => v + (stamps ? (j % 2 === 0 ? Math.sin(i) : Math.cos(i)) : 0)),
              true,
            ),
            s('g', { class: 'depth-closer' }, label(x(i), 117, `Position ${i}`)),
            s(
              'g',
              { class: 'depth-full' },
              label(x(i), 139, `${lookup} + ${stamp.toFixed(2)} ≈ ${(lookup + stamp).toFixed(2)}`.replaceAll('-', '−')),
            ),
          );
        });
      case 2:
        return [
          english.map((word, i) =>
            s(
              'g',
              {},
              box(37 + i * 59, 23, word, false, 49),
              route(`M${37 + i * 59} 32 Q${37 + i * 59} 58 155 73`, 1 + heads[head][2][i] / 20),
            ),
          ),
          box(155, 93, 'sleeps', true),
          label(78, 98, 'Blend →'),
          s(
            'g',
            { class: 'depth-closer' },
            matrix(
              214,
              28,
              heads[head].map((row) => row.map((n) => `${n}%`)),
              2,
              false,
              36,
            ),
            label(250, 113, 'Keys →'),
          ),
          s('g', { class: 'depth-full' }, label(160, 137, 'Join 8 × 64 = 512 → project to 512')),
        ];
      case 3:
        return [
          label(160, 19, 'The upper path keeps the original row'),
          norm(62, 'Attention'),
          strip(252, 99, [5, -5, 5, -5], true),
          s(
            'g',
            { class: 'depth-closer' },
            label(107, 91, '2 + 4 → 6 (add the branches)'),
            label(110, 112, '6 − 4 → 2 (centre the row)'),
            label(254, 119, '2 ÷ 2 → 1'),
          ),
          s('g', { class: 'depth-full' }, label(160, 138, 'LayerNorm(x + Attention(x))')),
        ];
      case 4:
        return [
          english.map((word, i) => {
            const y = 22 + i * 25;
            return s(
              'g',
              {},
              label(32, y, word),
              route(`M52 ${y - 4} H295`),
              box(80, y, 'Expand', false, 45),
              strip(134, y - 4, [6, 0, 7, 0], true, false),
              box(199, y, 'Shrink', false, 49),
              box(265, y, '+ Norm', false, 64),
            );
          }),
          ticks(102, 'Reader layers'),
          s('g', { class: 'depth-closer' }, label(160, 120, 'Clamp eg. −2 → 0, 3 → 3')),
          s('g', { class: 'depth-full' }, label(160, 138, '512 → 2048 → ReLU → 512')),
        ];
      case 5:
        return [
          box(46, 34, 'start', true),
          route('M75 29 H106 m-5 -4 l5 4 -5 4 M210 29 H242 m-5 -4 l5 4 -5 4'),
          box(158, 34, 'Look up + stamp', false, 104),
          box(270, 34, 'Writer'),
          route('M270 40 V55 Q270 64 256 64 H180 m5 -4 l-5 4 5 4'),
          box(151, 69, 'Die', true),
          route('M121 64 H73 Q46 64 46 81 v11 l-4 -4 m4 4 l4 -4'),
          box(81, 111, 'start', false),
          box(151, 111, 'Die', true),
          box(221, 111, '___', true),
          s('g', { class: 'depth-full' }, label(277, 95, '2 × 512')),
        ];
      case 6: {
        const input = prefix(training ? 3 : 1);
        return [
          label(27, 37, 'Query'),
          input.map((word, i) => label(77 + i * 45, 14, training || i === 1 ? (i === 0 ? 'start' : word) : 'start')),
          matrix(
            77,
            37,
            input.map((_, row) => keysFor(row, input.length).map((allowed) => (allowed ? '✓' : ''))),
            1,
            true,
            45,
          ),
          training ? input.map((_, i) => label(273, 37 + i * 25, `→ ${german[i]}`)) : box(238, 62, '→ Katze', true, 79),
          training ? s('g', { class: 'depth-full' }, label(274, 13, '−∞ → 0 share')) : null,
          !training ? norm(109, 'Prefix attention') : label(158, 138, 'Mask → attention → + Norm'),
        ];
      }
      case 7:
        return [
          english.map((word, i) =>
            s(
              'g',
              {},
              box(x(i), 22, word, i === 1),
              route(`M${x(i)} 28 Q${x(i)} 59 160 65`, 1 + bridge[i] / 15),
              label(x(i) + (i === 2 ? 31 : -29), 52, `${bridge[i]}%`),
            ),
          ),
          box(160, 78, 'Die', true, 45),
          label(48, 70, 'Query ↑'),
          label(264, 70, 'Values ↓'),
          label(160, 96, 'Attention + Norm → feed-forward + Norm'),
          ticks(128, 'Writer layers'),
          s('g', { class: 'depth-full' }, label(196, 49, 'K / V'), label(189, 77, 'Q')),
        ];
      case 8:
        return [
          vocab.map((word, i) => {
            const y = 30 + i * 32;
            const share = Math.round(100 * softmax(logits)[i]);
            return s(
              'g',
              {},
              label(44, y, word),
              s('rect', { x: 84, y: y - 12, width: 160, height: 15, rx: 4, class: 'arch-cell' }),
              s('rect', {
                x: 84,
                y: y - 12,
                width: 1.6 * share,
                height: 15,
                rx: 4,
                class: i ? 'arch-bar arch-fill' : 'arch-mark arch-fill',
              }),
              box(275, y, `${share}%`, false, 50),
              s('g', { class: 'depth-full' }, label(155, y + 14, `exp(ln ${[7, 2, 1][i]}) = ${[7, 2, 1][i]}`)),
            );
          }),
          label(160, 138, 'Writer row → vocabulary scores → chances'),
        ];
      default: {
        const words = prefix(written);
        return [
          label(160, 14, 'Same English memory → new writer pass'),
          words.map((word, i) => box(44 + i * 60, 82, word, i === words.length - 1, 55)),
          box(291, 44, written < 4 ? german[written] : 'Done', true, 51),
          written < 4 ? route(`M291 50 V66 Q291 77 275 77 H${49 + words.length * 60} l5 -4 m-5 4 l5 4`) : null,
          s(
            'g',
            { class: 'depth-closer' },
            label(160, 106, written < 4 ? `${words.length} prefix positions → ${german[written]}` : 'Die Katze schläft'),
          ),
          s(
            'g',
            { class: 'depth-full' },
            label(136, 138, `${words.length} × ${words.length} causal mask`),
            words.map((_, row) =>
              words.map((_, col) =>
                s('rect', {
                  x: 199 + col * 5,
                  y: 126 + row * 5,
                  width: 4,
                  height: 4,
                  class: col <= row ? 'arch-bar' : 'arch-cell',
                }),
              ),
            ),
          ),
        ];
      }
    }
  };

  const drawDiagram = (): void => {
    set(stageSvg, diagram());
    const depth = Number(document.documentElement.dataset.depth ?? 1);
    stageSvg.querySelectorAll('.depth-closer, .depth-full').forEach((element) => {
      if (depth < (element.classList.contains('depth-full') ? 3 : 2)) element.remove();
    });
  };

  const draw = (): void => {
    animation?.stop();
    const focused = local.contains(document.activeElement) ? Array.from(local.children).indexOf(document.activeElement as Element) : -1;
    const choices = controls[stage];
    for (const [i, button] of controls[0].entries()) toggle(button, i === token);
    toggle(controls[1][0], stamps);
    for (const [i, button] of controls[2].entries()) toggle(button, i === head);
    toggle(controls[6][0], training);
    controls[9][0].textContent = written === 4 ? 'Replay translation' : 'Write next';
    local.hidden = !choices.length;
    if (local.firstChild !== choices[0] || local.childElementCount !== choices.length) {
      set(local, choices);
      choices[focused]?.focus();
    }
    stageSvg.setAttribute('aria-label', `${stages[stage][0]}. ${stages[stage][1]}`);
    host.dataset.stage = String(stage + 1);
    chooser.value = String(stage);
    count.textContent = `Stage ${stage + 1} of ${stages.length}`;
    back.disabled = stage === 0;
    next.disabled = stage === stages.length - 1;
    const output = stage < 9 ? 'Die' : german.slice(0, Math.min(written, 3)).join(' ');
    set(
      map,
      h(
        'div',
        h('span', 'Source'),
        h('b.arch-chip', ...english.map((word) => h('span', word))),
        h('i', '→'),
        h('span.arch-block', { cls: stage < 5 && 'arch-active' }, 'Reader ×6'),
        h('i', '→'),
        h('span.arch-memory', { title: 'Three fixed English rows' }, 'Memory'),
      ),
      h(
        'div',
        h('span', stage === 9 && written === 4 ? 'Result' : 'Prefix'),
        h('b.arch-chip', h('span', output), stage === 9 && written === 4 ? '' : h('mark', '___')),
        h('i', '→'),
        h('span.arch-block', { cls: stage >= 5 && 'arch-active' }, 'Writer ×6'),
        h('i', '→'),
        h('span.arch-choice', stage >= 9 && written === 4 ? 'Stop' : 'Next'),
      ),
      h('span.arch-bridge', { 'aria-hidden': 'true' }, '↙'),
    );
    drawDiagram();
    const [title, idea, closer, full] = stages[stage];
    const finished = stage === 9 && written === 4;
    const waveStep = host.closest('.view')?.querySelector('[data-fig="aiayn-waves"]')?.closest<HTMLElement>('[data-step]')?.dataset.step;
    const link = stage === 1 && waveStep ? ` <a href="#${waveStep}">Explore the waves</a>.` : '';
    const intro = `<b>${title}.</b>`;
    const result = stage === 9 && !finished ? ` <b>${german[written]}</b> is next.` : '';
    f.say(
      finished
        ? {
            idea: 'Read the English sentence together. Write one German word at a time.',
            closer: 'The German prefix grew. The English memory stayed fixed.',
            full: 'The mask grew with the prefix. The fourth choice was stop.',
          }
        : {
            idea: `${intro}${result} ${idea}${link}`,
            closer: `${intro}${result} ${closer}${link}`,
            full: `${intro}${result} ${full}${link}`,
          },
    );
    if (UI.active(host) && UI.motion()) {
      const edges = stageSvg.querySelectorAll<SVGPathElement>('.arch-flow');
      const marks = stageSvg.querySelectorAll<SVGGElement>('.arch-arrive');
      const bars = stageSvg.querySelectorAll<SVGRectElement>('.arch-fill');
      animation = UI.tween(host, 430, (t) => {
        edges.forEach((edge) => {
          edge.style.strokeDasharray = '1 1';
          edge.style.strokeDashoffset = String(1 - t);
        });
        marks.forEach((mark) => {
          mark.style.transform = `translateY(${(1 - t) * -11}px)`;
        });
        bars.forEach((bar) => {
          bar.style.transform = `scaleX(${t})`;
        });
      });
    }
  };

  host.querySelector('.fig-say')!.addEventListener('learn-depth', drawDiagram);
  f.body.append(stageControl, h('div.arch-controls', back, play, next, reset), local);
  f.side.append(map, stageSvg);
  draw();
};

type UIChild = Parameters<typeof set>[1];
