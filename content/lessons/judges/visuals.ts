/**
 * Visuals for the lesson "judges" (Judges). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, s } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import { START, VOTES, WRITERS, crowd, expected, fresh, judges, marks, pair, record, se, type Table, seat } from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';
const CROWD = 30;
const REVEAL_AFTER = 12;

export default defineVisuals({
  /* Vote on pairs of sentences by three hidden writers and watch the ratings form. */
  'judge-arena': (host) => {
    const f = UI.fig(host, { do: 'Pick the better sentence of each pair', tag: 'Your votes', say: 'right' });
    const r = LM.rng(Math.floor(Math.random() * 1e9) || 1);
    let letters: string[] = [];
    let table: Table = fresh();
    let now = pair(r);

    const cards = [0, 1].map((side) => h('button.card', { type: 'button', onclick: () => choose(side) }, h('b'), h('span')));
    const count = h('div.count');
    const rows = WRITERS.map(() => h('div.rank', h('b'), h('span.track', h('i')), h('span.pts'), h('span.wl')));
    const reveal = UI.btn(
      'Show who they are',
      () => {
        const at = (i: number): string => b(letters[i]);
        const inOrder = table.ratings[0] > table.ratings[1] && table.ratings[1] > table.ratings[2];
        f.say(
          `${at(0)} is ${WRITERS[0].is}, ${at(1)} is ${WRITERS[1].is}, ${at(2)} is ${WRITERS[2].is}. ` +
            (inOrder
              ? 'The votes found that order without being told.'
              : `This table has another order. With ${table.votes} votes, that can happen.`),
        );
      },
      'ghost sm',
    );

    const draw = (): void => {
      cards.forEach((card, side) => {
        const text = now.says[side];
        card.children[0].textContent = letters[now.who[side]];
        card.children[1].textContent = text.endsWith(' .') ? text : text + ' …';
      });
      const order = [0, 1, 2].sort((x, y) => table.ratings[y] - table.ratings[x] || letters[x].localeCompare(letters[y]));
      const [lo, hi] = [START - 300, START + 300];
      rows.forEach((row, i) => {
        row.style.setProperty('--rank', String(order.indexOf(i)));
        row.children[0].textContent = letters[i];
        (row.children[1].firstElementChild as HTMLElement).style.width =
          UI.clamp(((table.ratings[i] - lo) / (hi - lo)) * 100, 3, 100) + '%';
        row.children[2].textContent = UI.num(table.ratings[i]);
        row.children[3].textContent = `${table.wins[i]} won, ${table.losses[i]} lost`;
      });
      count.textContent = `${table.votes} ${table.votes === 1 ? 'vote' : 'votes'}`;
      reveal.disabled = table.votes < REVEAL_AFTER;
    };

    const choose = (side: number): void => {
      const [w, l] = [now.who[side], now.who[1 - side]];
      const gap = table.ratings[w] - table.ratings[l];
      const moved = Math.round(record(table, w, l));
      const lead = [0, 1, 2].reduce((x, y) => (table.ratings[y] > table.ratings[x] ? y : x));
      f.say(
        table.votes === REVEAL_AFTER
          ? `After ${b(REVEAL_AFTER)} votes: ${b(letters[lead])} leads on ${b(UI.num(table.ratings[lead]))}. Want to know who they are?`
          : Math.abs(gap) < 1
            ? `${b(letters[w])} beat ${b(letters[l])}. They were rated equal, so it was no surprise either way: ${b(moved)} points change hands.`
            : gap < 0
              ? `${b(letters[w])} was rated lower and won. An upset moves more: ${b(moved)} points.`
              : `${b(letters[w])} was expected to win and did. Only ${b(moved)} points move.`,
      );
      now = pair(r);
      draw();
    };

    const reset = (): void => {
      letters = ['A', 'B', 'C'];
      for (let i = 2; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [letters[i], letters[j]] = [letters[j], letters[i]];
      }
      table = fresh();
      f.say(`Three writers, all rated ${b(UI.num(START))}. Which sentence is better?`);
      draw();
    };

    UI.add(f.body, [
      h(
        'div.stack',
        h('div.cards', { role: 'group', 'aria-label': 'Which sentence is better?' }, cards),
        h(
          'div.row',
          UI.btn(
            `Let ${CROWD} people vote`,
            () => {
              table = crowd(CROWD);
              const order = [0, 1, 2].sort((x, y) => table.ratings[y] - table.ratings[x]);
              f.say(
                `A rule stood in for ${CROWD} people: it prefers a sentence from the library. Ratings now ` +
                  order.map((i) => `${letters[i]} ${b(UI.num(table.ratings[i]))}`).join(', ') +
                  '.',
              );
              draw();
            },
            'ghost sm',
          ),
          reveal,
          UI.btn('Start again', reset, 'ghost sm'),
        ),
      ),
    ]);
    UI.add(f.side, [h('div.pad', count, h('div.league', rows))]);
    reset();
  },

  /* Two models write, and each grades both sets of sentences. */
  'judge-own': (host) => {
    const f = UI.fig(host, { do: 'Pick a judge. Whose sentences will it prefer?', tag: 'real', say: 'right' });
    f.say('Model 2 is reading its sea stories…');
    UI.work(host, seat, () => {
      const { wrote } = judges();
      const names = ['Model 1', 'Model 2'];
      const list = (i: number): HTMLElement =>
        h(
          'div.wrote',
          h('b', `${names[i]} wrote`),
          wrote[i].slice(0, 3).map((ids) =>
            h(
              'span',
              ids
                .slice(1)
                .map((t) => LM.vocab[t])
                .join(' '),
            ),
          ),
          h('small', `and ${wrote[i].length - 3} more`),
        );
      const bars = UI.bars(f.side, { lw: '5.4em' });

      const draw = (judge: number): void => {
        const row = marks()[judge];
        bars.set(
          row.map((p, i) => ({ t: i === judge ? 'its own' : names[i].toLowerCase(), p, v: p.toFixed(2), cls: i === judge ? 'hot' : '' })),
          { max: 1 },
        );
        const [own, other] = [b(row[judge].toFixed(2)), b(row[1 - judge].toFixed(2))];
        f.say(
          judge === 0
            ? `Model 1 gives its own sentences ${own} and model 2’s ${other}. To it, talk of decks and sailors is simply unlikely, so it marks it down.`
            : `Model 2 does the reverse: ${own} for its own, ${other} for model 1’s. Neither judge is measuring quality. Each is measuring how much the writing sounds like itself.`,
        );
      };

      UI.add(f.body, [
        h(
          'div.stack',
          h('div.both', list(0), list(1)),
          UI.seg<number>(
            [
              [0, 'Model 1'],
              [1, 'Model 2, read sea stories'],
            ],
            null,
            draw,
            { wrap: true, label: 'Judge' },
          ),
        ),
      ]);
      f.say(`Each model wrote ${b(wrote[0].length)} sentences. A judge’s mark is the chance per word it gives a set of them.`);
    });
  },

  /* A rating gap is a claim about a win rate: how many votes does it take to see it? */
  'judge-gap': (host) => {
    const f = UI.fig(host, { do: 'Slide the gap and the number of votes', tag: 'Real maths' });
    let gap = 50;
    let n: number = 100;
    const W = 320;
    const x = (p: number): number => 16 + p * (W - 32);
    const band = s('rect', { y: 20, height: 26, rx: 8, fill: 'var(--fill)', opacity: 0.45 });
    const at = s('line', { y1: 12, y2: 54, stroke: 'var(--deep)', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
    const svg = s(
      'svg',
      {
        viewBox: `0 0 ${W} 84`,
        width: '100%',
        role: 'img',
        'aria-label': 'A scale from 0 to 100% with the expected win rate, a band of two standard errors on each side, and a line at 50%',
      },
      s('rect', { x: 16, y: 20, width: W - 32, height: 26, rx: 8, fill: 'var(--card)', stroke: 'var(--line)' }),
      band,
      s('line', { x1: x(0.5), x2: x(0.5), y1: 10, y2: 56, stroke: 'var(--ink)', 'stroke-width': 1.25, 'stroke-dasharray': '3 3' }),
      at,
      [0, 0.5, 1].map((p) =>
        s('text', { class: 'svgm', x: x(p), y: 74, 'text-anchor': p === 0 ? 'start' : p === 1 ? 'end' : 'middle' }, p * 100 + '%'),
      ),
    );

    const draw = (): void => {
      const p = expected(START + gap, START);
      const e = 2 * se(p, n);
      const [lo, hi] = [Math.max(0, p - e), Math.min(1, p + e)];
      band.setAttribute('x', x(lo).toFixed(1));
      band.setAttribute('width', (x(hi) - x(lo)).toFixed(1));
      at.setAttribute('x1', x(p).toFixed(1));
      at.setAttribute('x2', x(p).toFixed(1));
      const head = `A gap of ${b(gap)} points means winning ${b(UI.pct(p))} of the time. With ${b(UI.num(n))} votes the band is ${b('± ' + (e * 100).toFixed(0))} points`;
      f.say(
        lo > 0.5
          ? `${head}, clear of 50%: the table can tell these two apart.`
          : `${head} and still reaches 50%. More votes are needed before this order means anything.`,
      );
    };

    const g = UI.slider({
      label: 'Rating gap',
      min: 0,
      max: 400,
      step: 10,
      value: gap,
      on: (v) => {
        gap = v;
        draw();
      },
    });
    const votes = UI.slider({
      label: 'Votes on this pair',
      min: 0,
      max: VOTES.length - 1,
      value: VOTES.indexOf(100),
      fmt: (i) => UI.num(VOTES[i]),
      on: (i) => {
        n = VOTES[i];
        draw();
      },
    });
    UI.add(f.body, [h('div.stack', g.el, votes.el)]);
    f.side.appendChild(svg);
    draw();
  },
});
