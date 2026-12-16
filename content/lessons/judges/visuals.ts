/**
 * Visuals for the lesson "judges" (Judges). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, s, set } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import { START, VOTES, WRITERS, crowd, expected, fresh, judges, marks, pair, record, se, type Table, seat } from './recipe';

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
    let before = [...table.ratings];
    let receipt = '';
    let identity = '';
    let math = '';

    const cards = [0, 1].map((side) => h('button.card', { type: 'button', onclick: () => choose(side) }, h('b'), h('span')));
    const count = h('div.count');
    const rows = WRITERS.map(() =>
      h('div.rank', h('b'), h('span.track', h('i'), h('b.rating-before.depth-closer')), h('span.pts'), h('span.wl')),
    );
    const reveal = UI.btn(
      'Show who they are',
      () => {
        identity = WRITERS.map((writer, i) => letters[i] + ': ' + writer.is).join(' · ');
        draw();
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
        (row.children[1].lastElementChild as HTMLElement).style.left = UI.clamp(((before[i] - lo) / (hi - lo)) * 100, 3, 99) + '%';
        row.children[2].textContent = UI.num(table.ratings[i]);
        row.children[3].textContent = `${table.wins[i]} won, ${table.losses[i]} lost`;
      });
      set(
        count,
        table.votes + (table.votes === 1 ? ' vote' : ' votes'),
        receipt ? h('span.depth-full', ' · ' + receipt) : h('span.depth-full', ' · initial ' + START),
      );
      const best = order[0];
      const tied = table.ratings[best] === table.ratings[order[1]];
      const status = tied ? 'Tied for the lead.' : letters[best] + ' leads on ' + UI.num(table.ratings[best]) + '.';
      f.say({
        idea: identity || status,
        closer: identity || status + ' ' + count.textContent + '.',
        full: identity || math || 'All three writers start at ' + START + ' points. A higher rating predicts more wins.',
      });
      reveal.disabled = table.votes < REVEAL_AFTER;
    };

    const choose = (side: number): void => {
      const [w, l] = [now.who[side], now.who[1 - side]];
      before = [...table.ratings];
      const e = expected(before[w], before[l]);
      const moved = record(table, w, l);
      receipt = letters[w] + ' +' + moved.toFixed(1) + ', ' + letters[l] + ' −' + moved.toFixed(1);
      math = letters[w] + ' expected ' + e.toFixed(3) + ', actual 1. ' + receipt + ' rating points.';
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
      before = [...table.ratings];
      receipt = math = identity = '';
      draw();
    };

    UI.add(f.body, [
      h(
        'div.stack',
        h('div.cards', { role: 'group', 'aria-label': 'Which sentence is better?' }, cards),
        h(
          'div.row',
          UI.btn(
            `Simulate ${CROWD} votes`,
            () => {
              table = crowd(CROWD);
              before = fresh().ratings;
              receipt = 'simulated';
              math = CROWD + ' simulated votes: the rule picks library matches, then uses a fair coin for ties.';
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
      const bars = UI.bars(f.side, { lw: '4.4em' });
      const scores = marks();
      const difference = h('p.note.depth-full');
      f.side.append(difference);
      let prior = [...scores[0]];

      const draw = (judge: number): void => {
        const row = scores[judge];
        bars.set(
          row.map((p, i) => ({
            t: i === judge ? 'Own' : 'Other',
            p,
            v: p.toFixed(2),
            mark: prior[i],
            cls: i === judge ? 'hot' : '',
          })),
          { max: 1 },
        );
        const gap = row[judge] - row[1 - judge];
        difference.textContent = 'Own − other: ' + gap.toFixed(3);
        prior = [...row];
        f.say({
          idea:
            Math.abs(gap) < 0.005
              ? 'The judge marks the two samples similarly.'
              : names[judge] + ' gives ' + (gap > 0 ? 'its own' : 'the other') + ' sample a higher mark.',
          closer: 'Own ' + row[judge].toFixed(2) + ', other ' + row[1 - judge].toFixed(2) + '. Gap ' + gap.toFixed(2) + '.',
          full: 'Per-word likelihood = exp(−mean next-token loss), calculated on sentences that ended with a full stop.',
        });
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
            0,
            draw,
            { wrap: true, label: 'Judge' },
          ),
        ),
      ]);
      draw(0);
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
    const edges = [
      s('line', { y1: 18, y2: 49, class: 'judge-edge depth-closer' }),
      s('line', { y1: 18, y2: 49, class: 'judge-edge depth-closer' }),
    ];
    const reading = h('p.note.judge-range.depth-full');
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
      edges,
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
      [lo, hi].forEach((v, i) => {
        edges[i].setAttribute('x1', String(x(v)));
        edges[i].setAttribute('x2', String(x(v)));
      });
      band.setAttribute('x', x(lo).toFixed(1));
      band.setAttribute('width', (x(hi) - x(lo)).toFixed(1));
      at.setAttribute('x1', x(p).toFixed(1));
      at.setAttribute('x2', x(p).toFixed(1));
      reading.textContent = (lo * 100).toFixed(1) + '% to ' + (hi * 100).toFixed(1) + '%';
      UI.trace(band);
      f.say({
        idea: 'The illustrative band ' + (lo > 0.5 ? 'clears' : 'includes') + ' the 50% tie line.',
        closer: UI.pct(p) + ' expected win share, ±' + (e * 100).toFixed(1) + ' points at ' + UI.num(n) + ' votes.',
        full: 'Expected share ' + p.toFixed(3) + ' ± 2√(p(1 − p) ÷ ' + UI.num(n) + '). Planning estimate.',
      });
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
    f.side.append(svg, reading);
    draw();
  },
});
