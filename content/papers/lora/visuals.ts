import { id } from '@/model/engine';
import { UI, h, pct, s, set, type Child } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import { depth, story } from '@/visuals/story';
import { project, published, shipRun, sizes } from './model';
import './figures.css';

const signed = (n: number): string => String(n).replace('-', '−');
const operand = (n: number): string => (n < 0 ? `(${signed(n)})` : signed(n));
const vector = (values: readonly number[]): string => `[${values.map(signed).join(', ')}]`;
const integer = (n: number): string => n.toLocaleString('en-US');

/* ---------- the idea: a plug-in goes in beside a frozen table, and comes out again ---------- */

const text = (x: number, y: number, copy: string, cls = ''): SVGElement => s('text', { x, y, class: cls }, copy);
const wire = (d: string, cls = ''): SVGElement => s('path', { d, pathLength: 1, class: `lora-wire ${cls}` });

/** A word in a rounded box, with what it is written above it. */
const tile = (x: number, word: string, what: string, cls = ''): SVGElement =>
  s(
    'g',
    { class: `lora-tile ${cls}` },
    s('rect', { x, y: 44, width: 62, height: 40, rx: 11 }),
    text(x + 31, 70, word),
    text(x + 31, 33, what, 'note'),
  );

function pathStory(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Step through the plug-in' });
  let folded = false;
  const line = h('output.lora-line.depth-before-full');
  const sums = h('output.lora-line.depth-full');
  // each choice is a view of a beat: trained and in is beat 4, out is beat 5
  const plugIn = UI.seg<'off' | 'on' | 'fold'>(
    [
      ['off', 'Off'],
      ['on', 'On'],
      ['fold', 'Folded in'],
    ],
    'off',
    (v) => {
      folded = v === 'fold';
      board.go(v !== 'off' ? 3 : board.at === 2 || board.at === 3 ? 4 : board.at);
    },
    { label: 'Plug-in' },
  );

  const board = story(f, {
    label: 'A plug-in beside a frozen table',
    beats: [
      { title: 'The frozen table', say: 'The input passes through a big table of the model’s numbers. These stay as they are.' },
      { title: 'Add two thin strips', say: 'Two thin strips of new numbers sit beside the table. Together they are tiny next to it.' },
      { title: 'Add the two results', say: 'The strips’ result is added to the table’s. At first the strips add nothing.' },
      {
        title: 'Train only the strips',
        say: 'Training changes only the strips. The correction grows, and the guess shifts to “deck”.',
      },
      { title: 'Take it out again', say: 'Remove the plug-in and the original model is back, exactly.' },
    ],
    draw(stage, i, from) {
      folded &&= i === 3;
      plugIn.setValue(folded ? 'fold' : i === 2 || i === 3 ? 'on' : 'off');
      line.textContent = folded ? '[2, 1] becomes [4, 0], with one table' : i === 3 ? '[2, 1] becomes [4, 0]' : '[2, 1] stays [2, 1]';
      sums.textContent = folded
        ? '(W + B · A) · [2, 1] = [4, 0]'
        : [
            'W · [2, 1] = [2, 1]',
            'B starts as all zeros',
            '[2, 1] + [0, 0] = [2, 1]',
            '[2, 1] + [2, −1] = [4, 0]',
            'W · [2, 1] = [2, 1], as at the start',
          ][i];
      const state = ['', 'new', 'new', 'trained', 'out'][i];
      const named = depth() > 1;
      const plug =
        i > 0
          ? s(
              'g',
              { class: `lora-plug ${state}` },
              wire('M35 84 V178 H102'),
              wire('M118 178 H142'),
              s('rect', { x: 103, y: 146, width: 14, height: 64, rx: 5 }),
              s('rect', { x: 143, y: 171, width: 64, height: 14, rx: 5 }),
            )
          : null;
      const join = i > 1 ? wire('M208 178 H237 V78', state) : null;
      const adds = [[], [], ['adds', 'nothing'], ['adds a', 'correction'], ['plug-in', 'out']][i];
      const out = tile(264, i === 3 ? 'deck' : 'mat', 'guess', i === 3 ? 'shifted' : '');
      stage.append(
        s(
          'svg',
          { viewBox: '0 0 330 218' },
          wire(i > 1 ? 'M66 64 H90 M212 64 H224 M250 64 H264' : 'M66 64 H90 M212 64 H264'),
          plug,
          join,
          tile(4, 'cat', 'input'),
          out,
          s('rect', { class: 'lora-table', x: 90, y: 3, width: 122, height: 122, rx: 16 }),
          text(151, 42, 'The model’s'),
          text(151, 63, 'table'),
          s('path', { class: 'lora-lock', d: 'M139 91 h24 v19 h-24 z M144 91 v-6 a7 7 0 0 1 14 0 v6' }),
          i > 0 ? text(175, 209, 'plug-in', 'note') : null,
          i > 1
            ? [
                s('circle', { class: i === 2 ? 'lora-plus look' : 'lora-plus', cx: 237, cy: 64, r: 13 }),
                s('path', { class: 'lora-sign', d: 'M230 64 h14 M237 57 v14' }),
                adds.map((word, k) => text(286, 140 + k * 18, word, 'note')),
              ]
            : null,
          named ? [text(194, 24, 'W', 'name'), i > 0 ? [text(90, 150, 'A', 'name'), text(175, 162, 'B', 'name')] : null] : null,
        ),
      );
      if (i !== from + 1 || i === 0) return;
      const fade = (el: Element | null, t: number): void => void (el as SVGElement | null)?.style.setProperty('opacity', String(t));
      UI.tween(stage, 600, (t) => {
        if (i === 1 && plug) plug.setAttribute('transform', `translate(0 ${20 * (1 - t)})`);
        if (i === 2 && join) {
          join.setAttribute('stroke-dasharray', '1');
          join.setAttribute('stroke-dashoffset', String(1 - t));
          if (t === 1) join.removeAttribute('stroke-dasharray');
        }
        if (i === 3) plug?.querySelectorAll('rect').forEach((r) => (r.style.fillOpacity = String(t)));
        if (i > 2) fade(out.querySelector('rect'), t);
      });
    },
  });

  board.extra.append(h('div.lora-extra.depth-closer', plugIn, line, sums));
}

/* ---------- see it happen: a plug-in trained on the course's own model ---------- */

// kept outside the figure: a reader who leaves mid-run comes back to a rebuilt figure and the same run
let run: ReturnType<typeof shipRun> | undefined;

function shipDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'real', do: 'Train the plug\u2011in, then take it out' });
  const base = model();
  const job = (run ??= shipRun(base));
  let out = false;
  const test = (sentence: string, word: string) => {
    const box = h('div.lora-test', h('p', `${sentence} ___`));
    const bars = UI.bars(box, { lw: '2.9em', max: 1 });
    const read = (m: typeof base): number => m.next(sentence.split(' '))[id[word]];
    f.side.append(box);
    return { read, show: (m: typeof base) => bars.set([{ t: word, p: read(m), v: pct(read(m)) }]) };
  };
  const deck = test('the cat slept on the', 'deck');
  const mat = test('the cat sat on the', 'mat');

  const draw = (): void => {
    const m = job.done && !out ? job.m : base;
    deck.show(m);
    mat.show(m);
    const b = (p: number): string => `<b>${pct(p)}</b>`;
    if (!job.done) f.say(`The course model has never read a ship story. Its chance for “deck” is ${b(deck.read(base))}.`);
    else if (out) f.say(`Plug-in out. “mat” is back at ${b(mat.read(base))}, exactly as before. The original numbers never changed.`);
    else
      f.say(
        `<b>${job.m.loraSize()}</b> trained numbers taught it ship stories: “deck” is now ${b(deck.read(m))}.` +
          (mat.read(m) < mat.read(base) - 0.05 ? ' It has also moved away from “mat”.' : ''),
      );
  };

  const which = UI.seg(
    [
      ['in', 'Plug-in in'],
      ['out', 'Plug-in out'],
    ],
    'in',
    (v) => {
      out = v === 'out';
      draw();
    },
    { label: 'Plug-in' },
  );
  const slot = h('div.lora-slot');
  const go = UI.btn('Train the plug-in', () => start(), 'go');
  const start = (): void => {
    go.disabled = true;
    go.textContent = 'Training…';
    UI.work(
      host,
      () => job.step(),
      () => {
        const held = document.activeElement === go || document.activeElement === document.body;
        set(slot, which);
        draw();
        if (held && UI.active(host)) which.querySelector('button')?.focus({ preventScroll: true });
      },
    );
  };
  set(slot, job.done ? which : go);
  f.body.append(h('p.lora-count', `Trained: ${integer(job.m.loraSize())} numbers. Frozen: ${integer(base.n)} numbers.`), slot);
  draw();
}

/* ---------- see it happen: how thin ---------- */

function rankDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Make the strips thicker or thinner' });
  const stops = [1, 4, 8, 32, 64];
  const picture = h('div');
  const draw = (rank: number): void => {
    const { table, strips } = sizes(rank);
    const thick = Math.max(3, rank * (84 / 64));
    const named = depth() > 1;
    set(
      picture,
      s(
        'svg',
        {
          class: 'lora-rank',
          viewBox: '0 0 330 142',
          role: 'img',
          'aria-label': `A full table of ${integer(table)} numbers, and two strips of ${integer(strips)} numbers`,
        },
        s('rect', { class: 'lora-table', x: 18, y: 6, width: 84, height: 84, rx: 8 }),
        s('rect', { class: 'lora-strip', x: 140, y: 90 - thick, width: 84, height: thick, rx: Math.min(5, thick / 2) }),
        s('rect', { class: 'lora-strip', x: 236, y: 6, width: thick, height: 84, rx: Math.min(5, thick / 2) }),
        text(60, 112, 'Full table', 'note'),
        text(60, 133, `${integer(table)} numbers`),
        text(230, 112, 'Two strips', 'note'),
        text(230, 133, `${integer(strips)} numbers`),
      ),
      named ? h('p.lora-line', `W is 64 × 64, A is ${rank} × 64, B is 64 × ${rank}`) : null,
    );
    const idea =
      strips < table
        ? `Strips of thickness <b>${rank}</b> hold <b>${integer(strips)}</b> numbers. The full table holds <b>${integer(table)}</b>.`
        : strips === table
          ? 'At this thickness the strips hold as many numbers as the table itself, so nothing is saved.'
          : 'At this thickness the strips hold more numbers than the table itself. The saving comes only from keeping them thin.';
    f.say({ idea, closer: idea, full: `${idea} The count is ${rank} × 64 + 64 × ${rank}.` });
  };
  let rank = 4;
  f.body.append(
    UI.slider({
      label: 'Thickness (rank)',
      min: 0,
      max: stops.length - 1,
      value: 1,
      fmt: (v) => stops[v],
      on: (v) => draw((rank = stops[v])),
    }).el,
  );
  f.side.append(picture);
  const redraw = (): void => {
    if (!picture.isConnected) return window.removeEventListener('learn-depth', redraw);
    draw(rank);
  };
  window.addEventListener('learn-depth', redraw);
  draw(rank);
}

/* ---------- what they found ---------- */

function results(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Published results', do: 'Compare what was trained with what it scored' });
  const { full, lora } = published;
  const bar = (label: string, value: string, share: number, note = ''): HTMLElement =>
    h(
      'div.lora-bar',
      h('span', label),
      h('b', value),
      h('i', h('i', { style: { width: `${share * 100}%` } })),
      note ? h('small', note) : null,
    );
  const block = (title: string, ...rows: Child[]): HTMLElement => h('div.lora-block', h('h4', title), rows);
  const scores = h('div');
  const tests = ['Score on database queries', 'Score on sentence pairs'];
  const draw = (task: number): void => {
    const [a, b] = [full.scores[task], lora.scores[task]];
    set(scores, block(tests[task], bar('Ordinary fine-tuning', `${a}%`, a / 100), bar('LoRA', `${b}%`, b / 100)));
    const every = integer(Math.round(full.millions / lora.millions / 1000) * 1000);
    f.say(
      task === 0
        ? `LoRA trained one number for every <b>${every}</b> that fine-tuning trained, and its score is almost the same.`
        : `This test, called MNLI, asks whether one sentence follows from another. Here LoRA scored <b>${b}%</b> against <b>${a}%</b>.`,
    );
  };
  const tasks = UI.chips(
    [
      [0, 'Database queries'],
      [1, 'Sentence pairs'],
    ],
    0,
    draw,
    { label: 'Test' },
  );
  // the second test is offered from Closer on, so Idea goes back to the one the text talks about
  const redraw = (): void => {
    if (!scores.isConnected) return window.removeEventListener('learn-depth', redraw);
    if (depth() > 1) return;
    tasks.setValue(0);
    draw(0);
  };
  window.addEventListener('learn-depth', redraw);
  f.body.append(
    block(
      'Numbers trained',
      bar('Ordinary fine-tuning', `${Math.round(full.millions / 1000)} billion`, 1),
      bar('LoRA', `${lora.millions} million`, lora.millions / full.millions, '↑ this sliver is LoRA’s whole bar'),
    ),
  );
  f.side.append(scores, h('div.lora-tests.depth-closer', tasks), h('p.note', 'GPT-3. Table 4 of the paper.'));
  draw(0);
}

/* ---------- the maths ---------- */

function worked(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Make the two numbers equal' });
  const lines = h('dl.lora-sums');
  const draw = (second: number): void => {
    const { ax, update, input, split } = project(second);
    const row = (name: string, value: string): Child[] => [h('dt', name), h('dd', value)];
    set(
      lines,
      row('The frozen table gives', vector(input)),
      row('First strip: the difference', `2 − ${operand(second)} = ${signed(ax)}`),
      row('Second strip: the correction', vector(update)),
      row('Added together', vector(split)),
    );
    f.say(
      ax === 0
        ? 'The two numbers are equal, so the difference is <b>0</b> and the plug-in adds nothing.'
        : `The difference is <b>${signed(ax)}</b>, so the plug-in moves ${vector(input)} to <b>${vector(split)}</b>.`,
    );
  };
  f.body.append(UI.slider({ label: 'Second number', min: -2, max: 4, value: 1, fmt: signed, on: draw }).el);
  f.side.append(lines);
  draw(1);
}

function matrix(name: string, rows: number[][]): HTMLElement {
  return h(
    'div.lora-matrix',
    h('b', name),
    h(
      'div',
      { style: { '--cols': rows[0].length } },
      rows.flat().map((v) => h('span', signed(v))),
    ),
  );
}

function fold(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Trace one output, then fold the plug-in in' });
  const picture = h('div.lora-fold');
  const { input, product, merged, split, folded, update } = project(1);
  let index = 0;
  let inside = false;
  const draw = (): void => {
    const [a, b] = merged[index];
    set(
      picture,
      h(
        'div',
        inside
          ? matrix('W + B · A', merged)
          : [
              matrix('W', [
                [1, 0],
                [0, 1],
              ]),
              matrix('B · A', product),
            ],
        matrix(
          'x',
          input.map((v) => [v]),
        ),
        matrix('h', [[(inside ? folded : split)[index]]]),
      ),
      h(
        'p',
        inside
          ? `${operand(a)} × 2 + ${operand(b)} × 1 = ${signed(folded[index])}`
          : `${input[index]} + ${operand(update[index])} = ${signed(split[index])}`,
      ),
    );
    f.say(
      inside
        ? `Folded into the table, one multiplication gives output ${index + 1} the same value: <b>${signed(folded[index])}</b>.`
        : `With the plug-in beside the table, output ${index + 1} is the table’s answer plus the correction: <b>${signed(split[index])}</b>.`,
    );
  };
  f.body.append(
    UI.seg(
      [
        [0, 'Output 1'],
        [1, 'Output 2'],
      ],
      0,
      (v) => {
        index = v;
        draw();
      },
      { label: 'Output to trace' },
    ),
    UI.seg(
      [
        [0, 'Beside'],
        [1, 'Folded in'],
      ],
      0,
      (v) => {
        inside = Boolean(v);
        draw();
      },
      { label: 'Where the plug-in is' },
    ),
  );
  f.side.append(picture);
  draw();
}

export default defineVisuals({
  'lora-path': pathStory,
  'lora-ship': shipDemo,
  'lora-rank': rankDemo,
  'lora-results': results,
  'lora-worked': worked,
  'lora-merge': fold,
});
