import { h, set, UI, type Child } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { depth, story, type Beat } from '@/visuals/story';
import { contributions, end, join, matches, measured, read, train, type Pair, type Rule } from './model';
import './figures.css';

const dot = (): HTMLElement => h('i.bpe-dot', { role: 'img', 'aria-label': 'end mark' });
/** A piece as the reader sees it: its letters, and a grey dot where a word ends. */
const spell = (piece: string): Child[] => [piece.replace(end, ''), piece.endsWith(end) ? dot() : null];
const tile = (piece: string, cls = ''): HTMLElement =>
  h('span.bpe-tile', { cls: `${piece === end ? 'bpe-end ' : ''}${cls}` }, spell(piece));
/** One word as tiles. The two halves of each `pair`, or each tile equal to `made`, are marked as looked at. */
const row = (tiles: readonly string[], pair?: Pair, made?: string): HTMLElement =>
  h(
    'div.bpe-tiles',
    tiles.map((t, i) => tile(t, matches(tiles, i, pair) || matches(tiles, i - 1, pair) || t === made ? 'look' : '')),
  );

const joinChip = ({ pair: [a, b] }: Rule, cls = ''): HTMLElement => h('span.bpe-join', { cls }, spell(a), h('small', '+'), spell(b));
const joins = (label: string, rules: readonly Rule[], cls: (i: number) => string = () => ''): HTMLElement =>
  h('div.bpe-joins', h('span', label), rules.length ? rules.map((rule, i) => joinChip(rule, cls(i))) : h('span', 'none yet'));

/** Slide the right tile of every looked-at pair into the left one, then show the glued result. */
function glue(stage: HTMLElement, before: HTMLElement, pair: Pair, after: () => void): void {
  const moving = [...before.querySelectorAll<HTMLElement>('.bpe-tiles')].flatMap((tiles) =>
    [...tiles.querySelectorAll<HTMLElement>('.look')].filter((_, k) => k % 2),
  );
  if (!moving.length || !pair) return after();
  stage.replaceChildren(before);
  UI.tween(
    stage,
    600,
    (t) => {
      // hold still for a moment first, so the pair can be seen before it moves
      const slide = Math.max(0, t * 1.5 - 0.5);
      for (const el of moving) el.style.translate = `${-13 * slide}px`;
    },
    () => {
      if (before.parentElement === stage) after();
    },
  );
}

/* ---------- the idea: the first joins ---------- */

const quote = ([a, b]: Pair): string => `“${a} ${b.replace(end, '') || 'end'}”`;

function build(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Step through the first joins' });
  let cap = 2;
  let lesson = train(cap);

  const beats = (): Beat[] => {
    const [first, second] = lesson.rules;
    const [a, b] = second.pair;
    const kept = 'Common words are whole. Rare ones are a few pieces. The list of joins is what the model keeps.';
    const deeper = 'Common words are whole, rare ones a few pieces. Change how common a word is and different pieces win.';
    const made = b === end ? `“${a}” and the end of the word are` : `“${(a + b).replace(end, '')}” is`;
    return [
      { title: 'Start with letters', say: 'Every word is spelled out. The grey dot marks where a word ends.' },
      {
        title: 'Find the commonest pair',
        say: `Count each pair of neighbours across all the copies. ${quote(first.pair)} is the most common.`,
      },
      { title: 'Glue it', say: 'That pair is now one piece, everywhere it appears.' },
      { title: 'Count again, glue again', say: `Repeat with the new pieces. ${made} now a single piece.` },
      {
        title: 'The joins are the result',
        say:
          cap === 2
            ? {
                idea: kept,
                closer: deeper,
                full: deeper,
              }
            : 'Change how common a word is and different pieces win. The list of joins is what the model keeps.',
      },
    ];
  };

  const copies = UI.slider({
    label: 'Copies of cap',
    value: cap,
    min: 1,
    max: 9,
    on: (v) => {
      cap = v;
      lesson = train(cap);
      board.go(4);
    },
  });

  const board = story(f, {
    label: 'Four words being glued into pieces',
    get beats() {
      return beats();
    },
    draw(stage, i, from) {
      // the slider belongs to the deeper depths
      if (depth() < 2 && cap !== 2) {
        cap = 2;
        lesson = train(cap);
        copies.set(cap);
        f.say(beats()[i].say);
      }
      const { frames, rules } = lesson;
      const done = [0, 0, 1, 2, 3][i];
      const rule = rules[done - 1];
      const scene = (at: number, pair?: Pair, made?: string, count?: Rule): HTMLElement =>
        h(
          'div.bpe-board',
          h(
            'div.bpe-words',
            frames[at].rows.map(({ count: n, tiles }) => h('div.bpe-word', row(tiles, pair, made), h('span.bpe-times', `× ${n}`))),
          ),
          h(
            'div.bpe-under',
            h(
              'div.bpe-count',
              count && [h('b', spell(count.pair[0]), ' ', spell(count.pair[1])), `: ${count.count} times`],
              count && i === 1
                ? h('small.depth-full', `Next best: ${frames[0].candidates[1].pair.join(' ')}, ${frames[0].candidates[1].count} times`)
                : null,
            ),
            joins('Joins so far:', rules.slice(0, at)),
          ),
        );
      const made = i === 2 || i === 3 ? rule.pair.join('') : undefined;
      const settle = (): void =>
        void stage.replaceChildren(scene(done, i === 1 ? rules[0].pair : undefined, made, i === 1 ? rules[0] : i === 3 ? rule : undefined));
      if (rule && i === from + 1) glue(stage, scene(done - 1, rule.pair, undefined, i === 3 ? rule : undefined), rule.pair, settle);
      else settle();
    },
  });

  board.extra.append(h('div.bpe-extra.depth-closer', copies.el));
}

/* ---------- see it happen: a word that was never there ---------- */

const fixed = train(2).rules;

function apply(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Read “catnap” with the same joins' });
  const frames = read('catnap', fixed);
  story(f, {
    label: 'The learned joins tried on the word catnap',
    beats: [
      { title: 'Spell the new word', say: '“Catnap” was not in the training text. Start with its letters, like any other word.' },
      { title: 'Try the first join', say: 'The first join is c next to a. They are here, so the two are glued.' },
      { title: 'Try the second join', say: 'The second join is ca next to t. They are here too, so “cat” is one piece.' },
      { title: 'Try the third join', say: 'This join needs a word to end after cat. Here it does not, so nothing happens.' },
      {
        title: 'Read it as pieces',
        say: 'Never seen in training, and still readable: known pieces. The whole-word list would have had a blank.',
      },
    ],
    draw(stage, i, from) {
      const last = i === 4;
      const done = Math.min(i, 3);
      const changed = done > 0 && frames[done].length < frames[done - 1].length;
      const made = last ? undefined : changed ? fixed[done - 1].pair.join('') : i === 3 ? 'cat' : undefined;
      const scene = (at: number, pair?: Pair, mark?: string): HTMLElement => {
        const word = row(frames[at], pair, mark);
        if (last) word.firstElementChild?.classList.add('known');
        return h(
          'div.bpe-board.bpe-reading',
          word,
          joins(last ? 'Joins tried:' : i ? 'Trying:' : 'Joins to try:', fixed, (k) =>
            last || !i ? '' : k === i - 1 ? 'now' : k < i ? '' : 'later',
          ),
          last ? h('div.bpe-slot', h('span.bpe-blank'), h('span', 'Whole-word list: ', h('b', 'unknown'))) : null,
        );
      };
      const settle = (): void => void stage.replaceChildren(scene(done, undefined, made));
      if (changed && !last && i === from + 1) glue(stage, scene(done - 1, fixed[done - 1].pair), fixed[done - 1].pair, settle);
      else settle();
    },
  });
}

/* ---------- what they found: two bars ---------- */

function results(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Paper’s numbers', do: 'Compare whole words with pieces' });
  type Mode = keyof typeof measured;
  let mode: Mode = 'rare';
  const draw = (): void => {
    const { unit, values } = measured[mode];
    const delta = values[1] - values[0];
    const by = `<b>${Number(Math.abs(delta).toFixed(1))} points</b>`;
    set(
      f.side,
      h(
        'div.bpe-plot',
        h('strong', unit),
        values.map((n, i) =>
          h(
            'div.bpe-bar',
            h(
              'div',
              h('span', i ? 'Pieces (BPE)' : 'Whole words + dictionary', h('small.depth-closer', i ? ' BPE-J90k' : ' WDict')),
              h('b', n.toFixed(1)),
            ),
            h('div.bpe-track', h('span', { style: { width: `${n}%` } })),
          ),
        ),
      ),
    );
    const idea = {
      rare: `On rare words the pieces won, by ${by} out of 100.`,
      unseen: `On words never seen in training, whole words won by ${by}. The dictionary could copy a name across.`,
      bleu: `Over the whole test set the pieces were ahead by ${by}, a small gap. Rare words are a small part of any text.`,
    }[mode];
    f.say({
      idea,
      closer: mode === 'bleu' ? idea : `${idea} The score is called <b>unigram F1</b>.`,
      full: mode === 'bleu' ? `${idea} Table 2, eight models combined.` : `${idea} It is unigram F1, from eight models combined (Table 2).`,
    });
  };
  const pick = UI.chips(
    (Object.keys(measured) as Mode[]).map((key) => [key, measured[key].label] as const),
    mode,
    (v) => {
      mode = v;
      draw();
    },
    { label: 'Score' },
  );
  pick.lastElementChild?.classList.add('depth-full');
  f.body.append(pick);
  const shallower = (): void => {
    if (!f.el.isConnected) return window.removeEventListener('learn-depth', shallower);
    if (depth() < 3 && mode === 'bleu') {
      mode = 'rare';
      pick.setValue(mode);
      draw();
    }
  };
  window.addEventListener('learn-depth', shallower);
  draw();
}

/* ---------- the maths, gently: how much shorter ---------- */

function budget(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Add joins and count the tiles' });
  const { frames } = train(2);
  const box = h('div.bpe-diagram');
  const draw = (step: number): void => {
    set(
      box,
      frames[step].rows.map(({ word, count, tiles }) => h('div.bpe-budget-row', h('b', `${word} ×${count}`), row(tiles))),
      h('strong', `${frames[step].total} tiles in the training text`),
      h('div.depth-full', `${frames[step].rows.map(({ count, tiles }) => `${count}×${tiles.length}`).join(' + ')} = ${frames[step].total}`),
    );
    f.say(
      step
        ? `That join was made <b>${frames[step - 1].total - frames[step].total}</b> times, and each one saved a tile. The text has gone from ${frames[0].total} tiles to <b>${frames[step].total}</b>.`
        : `With no joins, every letter and every end mark is a tile of its own: <b>${frames[0].total}</b> tiles in all.`,
    );
  };
  f.body.append(UI.slider({ label: 'Joins made', min: 0, max: 3, value: 0, on: draw }).el);
  f.side.append(box);
  draw(0);
}

/* ---------- the maths, in full: one tally ---------- */

const wording = ([a, b]: Pair): string => `${a} + ${b}`;

function tally(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Pick two neighbours and count the copies' });
  const box = h('div.bpe-diagram');
  const { frames, rules } = train(2);
  const pairs = [
    ['c', 'a'],
    ['a', 't'],
    ['a', 'a'],
    ['ca', 't'],
  ] as const;
  let choice = 0;
  let joined = false;
  function draw(): void {
    const overlap = choice === 2;
    const pair = pairs[choice];
    const rows = overlap ? [{ word: 'aaa', tiles: ['a', 'a', 'a', end], count: 1 }] : frames[Number(joined)].rows;
    const terms = contributions(rows, pair);
    const total = terms.reduce((sum, term) => sum + term.total, 0);
    set(
      box,
      terms.map(({ word, count, tiles, hits, total }) => [
        h('div.bpe-budget-row', h('b', word), row(tiles, pair), h('span.depth-closer', `${hits} × ${count} = ${total}`)),
        overlap ? h('div.bpe-brackets', h('span', 'Slots 1–2'), h('span', 'Slots 2–3')) : null,
      ]),
      h('strong', `${wording(pair)} · ${total} hits across copies`),
      h('div.depth-full', `C(a, b) = ${terms.map((term) => term.total).join(' + ')} = ${total}`),
      overlap ? h('div.bpe-budget-row', h('b', 'Join left'), row(join(rows[0].tiles, pair))) : null,
      !overlap && joined ? joins('Joined:', rules.slice(0, 1)) : null,
    );
    apply.disabled = joined || overlap;
    reset.disabled = !joined && choice === 0;
    const action = overlap
      ? 'Two hits share the middle a. Join once and save one tile.'
      : joined
        ? 'The first join glued c and a. Look for ca beside t now.'
        : 'Count touching tiles across all copies of each word.';
    f.say({
      idea: action,
      closer: 'Count the hits in one word, then multiply by how many copies of it there are.',
      full: 'C(a, b) adds those contributions across words. A hit never crosses a word boundary.',
    });
  }
  const pick = UI.seg(
    pairs.map((pair, i) => [i, wording(pair)] as const),
    choice,
    (v) => {
      choice = v;
      draw();
    },
    { label: 'Neighbour pair', wrap: true },
  );
  const apply = UI.btn(
    'Join c + a',
    () => {
      joined = true;
      draw();
      if (document.activeElement === apply || document.activeElement === document.body) reset.focus();
    },
    'sm go',
  );
  const reset = UI.btn(
    'Reset',
    () => {
      joined = false;
      choice = 0;
      pick.setValue(choice);
      draw();
      if (document.activeElement === reset || document.activeElement === document.body) apply.focus();
    },
    'sm ghost',
  );
  f.body.append(pick, h('div.bpe-buttons', apply, reset));
  f.side.append(box);
  draw();
}

export default defineVisuals({
  'bpe-case': build,
  'bpe-read': apply,
  'bpe-results': results,
  'bpe-budget': budget,
  'bpe-tally': tally,
});
