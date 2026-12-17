import { h, s, set, UI, type Child } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import { depth, story, type Beat } from '@/visuals/story';
import { direction, landing, map, nearest, results, type V } from './model';
import './figures.css';

/* ---------- the idea: one round of the guessing game ---------- */

// The drawing is 330 units wide, about one unit per pixel on a phone, so 16-unit type is 16px.
const widths = [44, 70, 44, 36, 44, 44];
const lefts = widths.map((_, i) => 9 + widths.slice(0, i).reduce((sum, w) => sum + w + 6, 0));
const mid = (i: number): number => lefts[i] + widths[i] / 2;
const sentence = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
const second = ['the', 'kitten', 'sat', 'on', 'the', 'rug'];
const SAT = 2;

/** One word tile. `kind`: '' plain, 'look' the thing this beat is about, 'open' a word not known yet. */
function tile(word: string, i: number, y: number, kind: '' | 'look' | 'open' = ''): SVGElement {
  return s(
    'g',
    { class: `w2v-tile ${kind}` },
    s('rect', { x: lefts[i], y, width: widths[i], height: 38, rx: 10 }),
    s('text', { x: mid(i), y: y + 25 }, word),
  );
}

/** A curved arrow over the sentence, from the top of one tile to the top of another. `t` draws it on, 0 to 1. */
function arrow(from: number, to: number): { el: SVGElement; at(t: number): void } {
  const [x1, x2] = [mid(from), mid(to) + (from < to ? -9 : 9)];
  const line = s('path', {
    d: `M${x1} 49 Q${(x1 + x2) / 2} ${28 - Math.abs(x2 - x1) * 0.3} ${x2} 45`,
    pathLength: 1,
    'stroke-dasharray': 1,
  });
  const head = s('path', { class: 'head', d: `M${x2 - 6} 41 L${x2} 51 L${x2 + 6} 41 Z` });
  return {
    el: s('g', { class: 'w2v-arrow' }, line, head),
    at(t) {
      line.setAttribute('stroke-dashoffset', String(1 - t));
      head.style.opacity = String(t > 0.9 ? 1 : 0);
    },
  };
}

/** A list of four numbers as four bars, which grow from `was` to `now`. With `ghost`, a dashed outline keeps `was` in view. */
function list(cx: number, y: number, w: number, now: number[], was?: number[], ghost = false): { el: SVGElement; at(t: number): void } {
  const gap = w / 3;
  const x = (k: number): number => cx - (4 * w + 3 * gap) / 2 + k * (w + gap);
  const bars = now.map((_, k) => s('rect', { class: 'w2v-bar', x: x(k), width: w, rx: w / 4 }));
  const at = (t: number): void => {
    bars.forEach((bar, k) => {
      const height = (was?.[k] ?? now[k]) * (1 - t) + now[k] * t;
      bar.setAttribute('y', String(y - height));
      bar.setAttribute('height', String(height));
    });
  };
  at(1);
  const old = (ghost ? was : undefined)?.map((height, k) =>
    s('rect', { class: 'w2v-was', x: x(k), y: y - height, width: w, height, rx: w / 4 }),
  );
  return { el: s('g', null, bars, old ?? []), at };
}

const note = (x: number, y: number, copy: string, cls = ''): SVGElement => s('text', { x, y, class: `w2v-note ${cls}` }, copy);

function windowStory(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Step through one round of the game' });
  let skip = false;
  let each = 1;
  const controls = h('div');

  const game = UI.seg(
    [
      ['cbow', 'CBOW'],
      ['skip', 'Skip-gram'],
    ],
    'cbow',
    (v) => {
      skip = v === 'skip';
      board.go(1);
    },
    { label: 'Game' },
  );
  const size = UI.slider({
    label: 'Neighbours on each side',
    min: 1,
    max: 2,
    value: 1,
    on: (v) => {
      each = v;
      board.go(1);
    },
  });

  const board = story(f, {
    label: 'One round of the guessing game',
    beats: [
      { title: 'Cover one word', say: 'One word is hidden. The model has to guess it.' },
      { title: 'Neighbours guess', say: 'The words on each side are the only help. This time the guess is “slept”.' },
      { title: 'Check and nudge', say: 'The text holds the answer. The guess was wrong, so the lists are nudged towards “sat”.' },
      {
        title: 'Same gap, same nudges',
        say: '“Kitten” fills the same gap as “cat”. The same nudges reach both, so their lists grow alike.',
      },
    ],
    draw(stage, i, from) {
      // the other game and the wider window are views of beat 2, so only that beat offers them
      controls.hidden = i !== 1;
      if (i !== 1 || depth() < 2) {
        skip = false;
        game.setValue('cbow');
      }
      if (depth() < 3) {
        each = 1;
        size.set(1);
      }
      // each beat is cropped to what it draws: a taller box would shrink the type when the stage is short
      const svg = s('svg', { viewBox: `0 0 330 ${i < 2 ? 188 : 236}` });
      const moving: ((t: number) => void)[] = [];
      const add = (...kids: Child[]): void => void UI.add(svg, kids);
      const line = (words: string[], y: number, kind: (j: number) => '' | 'look' | 'open'): void =>
        add(words.map((word, j) => tile(kind(j) === 'open' ? '?' : word, j, y, kind(j))));

      if (i === 0) {
        line(sentence, 54, (j) => (j === SAT ? 'open' : ''));
        add(note(165, 140, 'Which word is hidden?', 'big'));
      } else if (i === 1) {
        const near = sentence.flatMap((_, j) => (j !== SAT && Math.abs(j - SAT) <= each ? [j] : []));
        line(sentence, 54, (j) => (skip ? (j === SAT ? 'look' : near.includes(j) ? 'open' : '') : j === SAT ? 'open' : ''));
        const arrows = near.map((j) => (skip ? arrow(SAT, j) : arrow(j, SAT)));
        add(arrows.map((a) => a.el));
        const answer = skip
          ? s('g', null, note(165, 134, 'Which words are', 'big'), note(165, 162, 'next to “sat”?', 'big'))
          : s(
              'g',
              null,
              note(165, 122, 'the model guesses'),
              s('rect', { class: 'w2v-guess', x: 115, y: 134, width: 100, height: 42, rx: 12 }),
              note(165, 162, 'slept', 'word'),
            );
        add(answer);
        moving.push((t) => {
          arrows.forEach((a) => a.at(Math.min(1, t * 1.6)));
          (answer as SVGElement).style.opacity = String(Math.max(0, t * 2.5 - 1.5));
        });
        if (skip) f.say('Skip-gram shows the word and asks for its neighbours.');
      } else if (i === 2) {
        line(sentence, 16, (j) => (j === SAT ? 'look' : ''));
        add(note(165, 94, 'guessed “slept”, the text says “sat”'));
        const lists = [
          list(mid(1), 184, 9, [52, 26, 66, 38], [34, 46, 48, 58], true),
          list(mid(2) + 14, 184, 9, [58, 22, 60, 44], [44, 36, 46, 56], true),
          list(mid(3) + 38, 184, 9, [46, 32, 56, 34], [28, 50, 40, 52], true),
        ];
        add(
          lists.map((l) => l.el),
          ['cat', 'sat', 'on'].map((word, k) => note([mid(1), mid(2) + 14, mid(3) + 38][k], 206, word, 'word')),
          note(165, 230, 'dashed: the lists before the nudge'),
        );
        moving.push((t) => lists.forEach((l) => l.at(t)));
      } else {
        line(sentence, 6, (j) => (j === 1 ? 'look' : ''));
        line(second, 52, (j) => (j === 1 ? 'look' : ''));
        const cat = list(92, 196, 16, [62, 28, 80, 46]);
        const kitten = list(238, 196, 16, [58, 32, 77, 49], [24, 74, 30, 82]);
        add(cat.el, kitten.el, note(92, 222, 'cat', 'word'), note(238, 222, 'kitten', 'word'));
        const alike = s('g', null, note(165, 156, '≈', 'sign'), note(165, 184, 'alike'));
        add(alike);
        moving.push((t) => {
          kitten.at(t);
          alike.style.opacity = String(Math.max(0, t * 2.5 - 1.5));
        });
      }
      stage.append(svg);
      if (moving.length && i === from + 1) {
        const frame = (t: number): void => moving.forEach((m) => m(t));
        frame(0);
        UI.tween(stage, 600, frame);
      } else moving.forEach((m) => m(1));
    },
  });

  controls.append(h('div.w2v-game', h('span', { 'aria-hidden': 'true' }, 'Game'), game), h('div.w2v-size.depth-full', size.el));
  // the outer element goes at Idea with the depth; the inner one comes and goes with the beat
  board.extra.append(h('div.depth-closer', controls));
}

/* ---------- see it happen: nearest neighbours in the course's own model ---------- */

function nearDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'real', do: 'Pick a word. Who are its nearest neighbours?' });
  const head = h('p.w2v-head');
  f.side.append(head);
  const bars = UI.bars(f.side, { lw: '4.4em' });
  f.side.append(h('p.note', 'The nearer to 1, the more alike the two lists are.'));
  const draw = (word: string): void => {
    const top = nearest(model(), word);
    set(head, 'Lists most like the list for ', h('b', word));
    // rounded down, so that two different lists never read as a perfect 1.00
    bars.set(top.map(([t, score]) => ({ t, p: score, v: (Math.floor(score * 100) / 100).toFixed(2) })));
    const [[first, a], [next, b]] = top;
    const who = a - b < 0.01 ? `${first} and ${next}, about level` : first;
    const line = `Closest to <b>${word}</b>: ${who}. Nobody told the model they are alike. They fill the same gaps in its sentences.`;
    const deeper = `${line} The score is the <b>cosine</b> between the two lists: 1 means they point the same way.`;
    f.say({ idea: line, closer: deeper, full: deeper });
  };
  f.body.append(UI.chips(['cat', 'dog', 'mat', 'sat', 'fish'], 'cat', draw, { label: 'Word' }));
  draw('cat');
}

/* ---------- what they found: the test and the scores ---------- */

function evidenceDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Published results', do: 'Finish the second pair, then check' });
  const answer = h('span.w2v-word');
  const pair = (a: string, b: Child): Child[] => [h('span.w2v-word', a), h('span.w2v-to', { 'aria-label': 'to' }, '→'), b];
  let shown = false;
  const show = (): void => {
    answer.textContent = shown ? 'Norway' : '?';
    answer.classList.toggle('look', true);
    button.textContent = shown ? 'Hide the answer' : 'Show the answer';
    const [cbow, skip] = results.meaning;
    f.say(
      shown
        ? {
            idea: `Only <b>Norway</b> counts. On questions like this, skip-gram’s lists got <b>${skip}%</b> right and CBOW’s got <b>${cbow}%</b>.`,
            closer: `Only <b>Norway</b> counts. Both games had the same text and 640 numbers per word. Skip-gram got <b>${skip}%</b>, CBOW <b>${cbow}%</b>.`,
            full: `Only <b>Norway</b> counts. Skip-gram is <b>${skip - cbow}</b> points ahead on meaning and <b>${results.grammar[0] - results.grammar[1]}</b> points behind on grammar.`,
          }
        : 'Athens is the capital of Greece. Which word stands in the same relation to Oslo?',
    );
  };
  const button = UI.btn(
    '',
    () => {
      shown = !shown;
      show();
    },
    'sm',
  );
  f.body.append(h('div.w2v-pairs', pair('Athens', h('span.w2v-word', 'Greece')), pair('Oslo', answer)), button);
  for (const [title, [cbow, skip]] of [
    ['Meaning questions', results.meaning],
    ['Grammar questions', results.grammar],
  ] as const) {
    f.side.append(h('p.w2v-head', title));
    UI.bars(f.side, { lw: '6.5em', max: 100 }).set([
      { t: 'CBOW', p: cbow, v: `${cbow}%` },
      { t: 'Skip-gram', p: skip, v: `${skip}%` },
    ]);
  }
  f.side.append(h('p.note', 'Questions answered exactly. Table 3 of the paper.'));
  show();
}

/* ---------- the maths: the same step from another word ---------- */

const n = (x: number): string => Number(x.toFixed(3)).toString();

function arrowStory(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Maths on invented inputs', do: 'Take the same step from another word' });
  let word: 'smallest' | 'smaller' = 'smallest';
  const beat = (title: string, idea: string): Beat => ({ title, say: idea });
  const beats = (): Beat[] => {
    const b = map[word];
    const d = direction(landing, b);
    const short = [
      beat('Take one step', 'Each word is a point. To get from “big” to “biggest”, you go two squares up.'),
      beat('Take it again from small', 'Two squares up from “small” lands on “smallest”. That is how the lists answer the question.'),
    ];
    if (depth() < 3) return short;
    return [
      ...short,
      beat('Multiply the numbers across', `Both arrows start at zero. Across, the landing point has 3 and “${word}” has ${b[0]}.`),
      beat('Multiply the numbers up', `Up, the landing point has 3 and “${word}” has ${b[1]}.`),
      beat('Add the two results', 'The total is large when both arrows are long, and when they point the same way.'),
      beat('Measure the first arrow', 'Square each of its two numbers, add them and take the square root.'),
      beat('Measure the second arrow', `The same sum gives the length of the arrow to “${word}”.`),
      beat('Multiply the lengths', 'This is how large the total could be if the two arrows pointed exactly the same way.'),
      beat('Divide', `Dividing takes the lengths out of it. What is left, <b>${n(d.score)}</b>, is only about direction.`),
      beat(
        'Read the score',
        d.score > 0.999
          ? 'A score of <b>1</b>: the two arrows point in exactly the same direction.'
          : `A score of <b>${n(d.score)}</b> is below 1: the two arrows point in slightly different directions.`,
      ),
      beat('Try the other word', 'Switch the word under the drawing. The same sums give it its own score.'),
      beat('Keep the best word', '“Smallest” scores 1 and “smaller” scores 0.949, so the test answers “smallest”.'),
    ];
  };

  const xy = ([x, y]: V): V => [78 + x * 42, 184 - y * 42];
  const line = (from: V, to: V, cls: string): SVGElement => {
    const [[x1, y1], [x2, y2]] = [xy(from), xy(to)];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
    const back = (side: number): string => `${x2 - ux * 13 - uy * 6 * side} ${y2 - uy * 13 + ux * 6 * side}`;
    return s(
      'g',
      { class: `w2v-step ${cls}` },
      s('line', { x1, y1, x2: x2 - ux * 10, y2: y2 - uy * 10 }),
      s('path', { d: `M${x2} ${y2} L${back(1)} L${back(-1)} Z` }),
    );
  };
  const dot = (name: string, p: V, dx: number, dy: number, look = false): SVGElement => {
    const [x, y] = xy(p);
    return s(
      'g',
      { class: look ? 'w2v-dot look' : 'w2v-dot' },
      s('circle', { cx: x, cy: y, r: look ? 11 : 5 }),
      s('text', { x: x + dx, y: y + dy, 'text-anchor': dx < 0 ? 'end' : 'start' }, name),
    );
  };

  const choose = UI.seg(
    [
      ['smallest', 'smallest'],
      ['smaller', 'smaller'],
    ],
    word,
    (v) => {
      word = v;
      board.go(board.at);
    },
    { label: 'Word to test' },
  );

  const board = story(f, {
    label: 'A map of four invented words',
    get beats() {
      return beats();
    },
    draw(stage, i, from) {
      if (i < 2) {
        const step = i ? line(map.small, landing, '') : null;
        stage.append(
          s(
            'svg',
            { viewBox: '0 0 330 206' },
            [0, 1, 2, 3, 4].map((k) =>
              s('path', { class: 'w2v-grid', d: `M${xy([0, k]).join(' ')} H${xy([4, k])[0]} M${xy([k, 0]).join(' ')} V${xy([k, 4])[1]}` }),
            ),
            line(map.big, map.biggest, ''),
            step,
            dot('big', map.big, -12, 6),
            dot('biggest', map.biggest, -12, 6),
            dot('small', map.small, 14, 6),
            dot('smallest', map.smallest, 16, 6, i > 0),
          ),
        );
        if (step && i === from + 1) UI.tween(stage, 600, (t) => (step.style.opacity = String(t)));
        return;
      }
      const b = map[word];
      const d = direction(landing, b);
      const sum = [
        `3 × ${b[0]} = ${d.products[0]}`,
        `3 × ${b[1]} = ${d.products[1]}`,
        `${d.products.join(' + ')} = ${d.dot}`,
        `√( 3² + 3² ) ≈ ${n(d.aLength)}`,
        `√( ${b[0]}² + ${b[1]}² ) ≈ ${n(d.bLength)}`,
        `${n(d.aLength)} × ${n(d.bLength)} ≈ ${n(d.lengths)}`,
        `${d.dot} ÷ ${n(d.lengths)} ≈ ${n(d.score)}`,
        `cosine = ${n(d.score)}`,
        `cosine = ${n(d.score)}`,
        `1 > 0.949`,
      ][i - 2];
      stage.append(
        s(
          'svg',
          { viewBox: '30 8 290 196' },
          line([0, 0], landing, word === 'smallest' ? '' : 'other'),
          word === 'smaller' ? line([0, 0], b, '') : null,
          dot('zero', [0, 0], -10, 14),
          dot(word === 'smallest' ? 'smallest' : 'landing point', landing, -16, -4),
          word === 'smaller' ? dot('smaller', b, 14, 14) : null,
        ),
        h('div.w2v-sum', sum),
      );
    },
  });
  board.extra.append(h('div.w2v-game.depth-full', h('span', { 'aria-hidden': 'true' }, 'Test'), choose));
}

export default defineVisuals({
  'word2vec-window': windowStory,
  'word2vec-near': nearDemo,
  'word2vec-evidence': evidenceDemo,
  'word2vec-arrow': arrowStory,
});
