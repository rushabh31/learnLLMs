/**
 * Visuals for the lesson "reason": teaching the model to think before it answers.
 * 'scratch' is an illustration; the reward rule inside 'rl' is computed for real.
 */
import * as LM from '@/model/engine';
import { UI, h, set, pct, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { model } from '@/visuals/shared';
import './figures.css';
import { CTX, G, LIMIT, WANT, round as groupRound, start, type Round as GroupRound } from './recipe';

/** Text the model just wrote, shown with the yellow marker. */
const mark = (t: string): HTMLElement => h('span.nw-w', t);

/* ---------- scratch: one question, answered straight away or in steps ---------- */

type Mode = 'fast' | 'slow';

interface WorkingStep {
  /** the line the model writes */
  text: string;
  /** indexes of the earlier lines this one looks back at (they get underlined) */
  uses: number[];
}

const SCRATCH = {
  question: 'A cat sleeps 14 hours a day. How many hours is it awake in a week?',
  /** the wrong answer the model blurts out when it does not think first */
  fastAnswer: '98 hours.',
};

const WORKING: WorkingStep[] = [
  { text: 'A day has 24 hours.', uses: [] },
  { text: '24 − 14 = 10, so it is awake 10 hours a day.', uses: [0] },
  { text: 'A week has 7 days.', uses: [] },
  { text: '10 × 7 = 70.', uses: [1, 2] },
  { text: 'Answer: 70 hours.', uses: [3] },
];

/* ---------- rl: try, mark the answers, reinforce ---------- */

interface Strategy {
  /** short name shown on each attempt */
  short: string;
  /** full name shown next to the bars */
  name: string;
  /** how often this way of answering gets the right answer */
  success: number;
}

const STRATEGIES: Strategy[] = [
  { short: 'Guess', name: 'Guess straight away', success: 0.15 },
  { short: 'Steps', name: 'Work in steps', success: 0.7 },
  { short: 'Check', name: 'Steps, then check', success: 0.95 },
];

/** Attempts per round. */
const ATTEMPTS = 8;

interface Round {
  /** which strategy each attempt used */
  acts: number[];
  /** 1 if that attempt was right, 0 if not */
  rew: number[];
}

export default defineVisuals({
  scratch: (host) => {
    const f = UI.fig(host, { do: 'One question, answered two ways', tag: 'sketch' });
    let mode: Mode = 'fast';
    let k = 0;
    const text = h('div');
    const nextRow = h('div.mt');
    const out = h('div.pad', text, nextRow);
    const next = UI.btn(
      'Write the next step',
      () => {
        k = (k + 1) % WORKING.length;
        draw();
      },
      'go',
    );

    nextRow.append(next);
    const draw = (): void => {
      nextRow.hidden = mode === 'fast';
      if (mode === 'fast') {
        set(
          text,
          h('div.pad-h', 'The model writes', h('span.depth-closer', '14 × 7')),
          h(
            'div.story',
            { style: { 'font-size': '16px' } },
            mark(SCRATCH.fastAnswer),
            h('span.depth-full', ' asleep'),
            ' ',
            h('b', { style: { color: 'color-mix(in oklab, var(--bad) 80%, var(--ink))' } }, '✗'),
          ),
        );
        f.say({
          idea: 'The answer counts sleep. The question asks for awake time.',
          closer: '14 hours asleep per day × 7 days = 98 hours asleep.',
          full: 'Missing subtraction: 24 − 14 = 10 hours awake per day. 10 × 7 = 70 hours awake per week.',
        });
        return;
      }
      const uses = WORKING[k].uses;
      const lines = WORKING.slice(0, k + 1).map((st, i) => {
        const value = st.text.split(/(\d+(?: hours?| days?)?)/).map((part, j) => (j % 2 ? h('strong.scratch-value', part) : part));
        return h(
          'div',
          { cls: i === k ? 'now' : uses.includes(i) ? 'scratch-source' : '' },
          h('b.scratch-no', i + 1),
          i === k ? h('span.nw-w', value) : h('span', value),
          i === 4 && k === 4 ? [' ', h('b', { style: { color: 'color-mix(in oklab, var(--good) 80%, var(--ink))' } }, '✓')] : null,
        );
      });
      next.textContent = k < WORKING.length - 1 ? 'Write the next step' : 'Watch again';
      set(
        text,
        h('div.pad-h', h('span', 'The model writes its working'), h('span', k + 1 + ' of ' + WORKING.length)),
        h('div.story', { style: { 'font-size': '14.5px', 'line-height': '1.6' } }, lines),
      );
      const revealed = out.querySelector('.now');
      if (revealed) UI.trace(revealed);
      f.say({
        idea: 'The new line joins the context for the next prediction.',
        closer: uses.length
          ? 'Step ' + (k + 1) + ' uses ' + uses.map((i) => 'step ' + (i + 1)).join(' and ') + '.'
          : 'A new fact supplies context for a later line.',
        full:
          k < 1
            ? 'A day supplies 24 hours.'
            : k < 3
              ? '24 h/day − 14 h/day asleep = 10 h/day awake.'
              : '10 h/day × 7 days = 70 hours awake. Compare 14 × 7 = 98 hours asleep.',
      });
    };

    const choose = UI.seg<Mode>(
      [
        ['fast', 'Answer straight away'],
        ['slow', 'Think first'],
      ],
      mode,
      (v) => {
        mode = v;
        k = 0;
        draw();
      },
      { label: 'How to answer' },
    );
    UI.add(f.body, [
      h('div.chat', h('div.bubble.u', SCRATCH.question.split('awake')[0], h('mark', 'awake'), SCRATCH.question.split('awake')[1])),
      h('div.mt', choose),
    ]);
    f.side.appendChild(out);
    draw();
  },

  rl: (host) => {
    const f = UI.fig(host, { do: 'Let it try, mark the answers, reinforce', tag: 'Simulation', cols: '1.3fr 1fr' });
    /** the attempts turning over, one by one, before the bars move */
    let marking: Loop | null = null;
    /** one score per strategy; softmax turns them into chances */
    let z: number[] = [];
    let earlier: number[] = [];
    let latest: Round | null = null;
    let rng: LM.Rng = LM.rng(21);
    let rounds = 0;
    let right = 0;
    let total = 0;
    const tries = h('div.tries');
    const bx = h('div.mt');
    const bars = UI.bars(bx);
    const st = h('div.stat.mt');

    const probs = (): number[] => LM.softmax(z, 1);

    /** Redraw the bars and the counters; `last` is the number right in the latest round. */
    const paint = (last: number | null): void => {
      const p = probs();
      bars.set(
        STRATEGIES.map((x, i) => ({
          t: x.name,
          p: p[i],
          mark: earlier[i],
          cls: i === 0 ? 'c-bad' : i === 2 ? 'c-good' : '',
        })),
      );
      set(
        st,
        h('div', h('b', rounds), h('span', 'rounds')),
        h('div', h('b', total ? Math.round((right / total) * 100) + '%' : '–'), h('span', 'correct so far')),
        h('div', h('b', last == null ? '–' : last + ' of 8'), h('span', 'correct this round')),
      );
      const summary = STRATEGIES.map((st, j) => {
        const ids = latest?.acts.flatMap((a, i) => (a === j ? [i] : [])) ?? [];
        return st.short + ' ' + ids.filter((i) => latest?.rew[i]).length + '/' + ids.length;
      });
      [...bars.el.children].forEach((row, i) =>
        row
          .querySelector('.t')
          ?.append(
            h('small.depth-closer.strategy-read', latest ? ' · ' + summary[i].split(' ').at(-1) : ' · 0/0'),
            h('small.depth-full.strategy-read', pct(STRATEGIES[i].success) + ' preset'),
          ),
      );
      f.say({
        idea: last === null ? 'Run eight simulated attempts.' : last + ' of 8 attempts succeeded.',
        closer: last === null ? 'Ticks mark the previous strategy shares.' : summary.join(' · ') + ' correct.',
        full: 'Preset success: 15%, 70%, 95%. Current sampling: ' + p.map(pct).join(', ') + '.',
      });
    };

    /** One round: 8 attempts, then reinforce whatever did better than the round's average. */
    const round = (): Round => {
      const p = probs();
      const acts: number[] = [];
      const rew: number[] = [];
      for (let i = 0; i < ATTEMPTS; i++) {
        const a = LM.sample(p, rng);
        acts.push(a);
        rew.push(rng() < STRATEGIES[a].success ? 1 : 0);
      }
      const base = rew.reduce((a, b) => a + b, 0) / 8;
      acts.forEach((a, i) => {
        for (let j = 0; j < 3; j++) {
          z[j] += (0.9 * (rew[i] - base) * ((j === a ? 1 : 0) - p[j])) / 2;
        }
      });
      rounds++;
      right += base * 8;
      total += 8;
      return { acts, rew };
    };

    /** Show the round with its first n attempts marked. */
    const show = (r: Round, n: number): void => {
      set(
        tries,
        r.acts.map((a, i) =>
          i < n
            ? h('div.try.' + (r.rew[i] ? 'y' : 'n'), h('b', i + 1 + ' ' + (r.rew[i] ? '✓' : '✗')), STRATEGIES[a].short)
            : h('div.try', h('b', i + 1), STRATEGIES[a].short),
        ),
      );
    };

    /** Run n rounds (n is at least 1) and show the last one. */
    const run = (n: number): void => {
      earlier = probs();
      let r = round();
      for (let i = 1; i < n; i++) r = round();
      latest = r;
      marking?.stop();
      let shown = -1;
      marking = UI.tween(
        host,
        ATTEMPTS * 80,
        (t) => {
          const k = Math.floor((1 - Math.cbrt(1 - t)) * ATTEMPTS);
          if (k !== shown) show(r, (shown = k));
        },
        () => paint(r.rew.reduce((a, b) => a + b, 0)),
      );
    };

    const reset = (): void => {
      marking?.stop();
      z = [1.2, 0.2, -0.8];
      earlier = probs();
      latest = null;
      rng = LM.rng(21);
      rounds = 0;
      right = 0;
      total = 0;
      set(
        tries,
        Array.from({ length: ATTEMPTS }, (_, i) => h('div.try', h('b', i + 1))),
      );
      paint(null);
    };

    UI.add(f.body, [
      h(
        'div.row',
        UI.btn('Run 8 attempts', () => run(1), 'go sm'),
        UI.btn('Run 10 rounds', () => run(10), 'ghost sm'),
        UI.btn('Start again', reset, 'ghost sm'),
      ),
      st,
    ]);
    UI.add(f.side, [tries, bx]);
    reset();
  },

  'rl-group': (host) => {
    const f = UI.fig(host, { do: 'Run a round of eight tries, with and without the limit', tag: 'real' });
    let limit: 'off' | 'on' = 'off';
    let run = start();
    let history: GroupRound[] = [];

    const signed = (x: number): string => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2);

    const tiles = h('div.group');
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const st = h('div.stat');

    const initial = model().next(CTX);
    const mean = h('p.mean-witness.depth-closer');

    const paint = (): void => {
      const r = history.at(-1);
      set(
        tiles,
        mean,
        Array.from({ length: G }, (_, i) => {
          if (!r) return h('div.g', h('b', i + 1));
          const hit = r.tries[i] === WANT;
          return h(
            'div.g',
            { 'data-adv': r.adv[i] === 0 ? 'equal' : hit ? 'above' : 'below' },
            h('b', LM.vocab[r.tries[i]]),
            h('span.depth-full', { title: r.clipped[i] ? 'Clipped' : undefined }, signed(r.adv[i]) + (r.clipped[i] ? '*' : '')),
          );
        }),
      );
      bars.set(UI.topItems(run.pol.next(CTX), 5, 'sofa', ['sofa']).map((item) => ({ ...item, mark: initial[LM.id[item.t]] })));
      set(mean, r ? 'Mean ' + r.mean.toFixed(2) : 'Group mean', h('span.depth-full', ' · reward: sofa'));
      if (r) UI.trace(mean);
      set(st, h('div', h('b', history.length), h('span', 'round')), h('div', h('b', pct(run.pol.next(CTX)[WANT])), h('span', 'sofa')));
      const k = r ? Math.round(r.mean * G) : 0;
      f.say({
        idea: !r
          ? 'Run a group. Only sofa earns a reward.'
          : r.mean === 0 || r.mean === 1
            ? 'All rewards match. This round gives no update.'
            : 'Tries above the mean push up, and tries below push down.',
        closer: r
          ? k + ' ÷ ' + G + ' = ' + r.mean.toFixed(2) + ' mean reward. Sofa ' + pct(r.before) + ' → ' + pct(r.after) + '.'
          : 'The dashed ticks show the initial distribution.',
        full: r
          ? '+reward ' +
            signed(1 - r.mean) +
            ', no reward ' +
            signed(-r.mean) +
            '. Clipped: ' +
            r.clipped.filter(Boolean).length +
            '/' +
            G +
            '.'
          : 'Each advantage is its reward less the group mean.',
      });
    };

    const reset = (): void => {
      run = start();
      history = [];
      paint();
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.seg<'off' | 'on'>(
          [
            ['off', 'No limit'],
            ['on', 'Limit on'],
          ],
          limit,
          (v) => {
            limit = v;
            reset();
          },
          { label: 'Limit on each round' },
        ),
        h(
          'div.row',
          UI.btn(
            'Run a round',
            () => {
              history.push(groupRound(run, limit === 'on' ? LIMIT : 0));
              paint();
            },
            'go',
          ),
          UI.btn('Start again', reset, 'ghost'),
        ),
        tiles,
      ),
    ]);
    UI.add(f.side, [barBox, st]);
    reset();
  },

  'pg-nudge': (host) => {
    const f = UI.fig(host, { do: 'The checker rewards only “sofa”. Pick what the model tried', tag: 'real' });
    const p = model().next('the cat sat on the');
    const J = p[LM.id.sofa];
    const bx = h('div');
    const rows = ['mat', 'sofa', 'chair', 'floor', 'box'].map((w) => {
      const bar = h('i');
      const value = h('b');
      const el = h('div.pg-row', h('span', w), h('div.pg-track', bar, h('i.pg-zero.depth-closer')), value);
      bx.append(el);
      return { w, bar, value, el };
    });
    let tried = 'sofa';
    let baseline: 'avg' | 'none' = 'avg';

    const signed = (x: number): string => (x > 0.005 ? '+' : x < -0.005 ? '−' : '') + Math.abs(x).toFixed(2);

    const draw = (): void => {
      const hit = tried === 'sofa';
      const nudge = MX.pgNudge(p, LM.id[tried], hit ? 1 : 0, baseline === 'avg' ? J : 0);
      rows.forEach(({ w, bar, value, el }) => {
        const x = nudge[LM.id[w]];
        bar.style.left = 50 + 50 * Math.min(0, x) + '%';
        bar.style.width = 50 * Math.abs(x) + '%';
        set(value, h('span.depth-full', signed(x)));
        el.classList.toggle('chosen', w === tried);
      });
      const base = baseline === 'avg' ? J : 0;
      const reward = hit ? 1 : 0;
      const target = LM.id[tried];
      f.say({
        idea: 'The chosen token’s score moves ' + (reward === base ? 'nowhere' : reward > base ? 'up' : 'down') + '.',
        closer: tried + ' earned ' + reward + ' against baseline ' + base.toFixed(2) + '. Score change ' + signed(nudge[target]) + '.',
        full:
          '(' + reward + ' − ' + base.toFixed(2) + ') × (1 − ' + p[target].toFixed(2) + ') ≈ ' + signed(nudge[target]) + ' before scaling.',
      });
    };

    f.body.appendChild(
      h(
        'div.stack',
        UI.chips<string>(
          ['mat', 'sofa', 'chair', 'box'],
          tried,
          (v) => {
            tried = v;
            draw();
          },
          { label: 'The model tried' },
        ),
        UI.seg<'avg' | 'none'>(
          [
            ['avg', 'Subtract the average'],
            ['none', 'No baseline'],
          ],
          baseline,
          (v) => {
            baseline = v;
            draw();
          },
          { label: 'Baseline' },
        ),
      ),
    );
    f.side.appendChild(
      h(
        'div.stack',
        bx,
        h(
          'div.key',
          h('span', { style: { '--c': 'var(--good)' } }, 'right of zero: increase'),
          h('span', { style: { '--c': 'var(--bad)' } }, 'left of zero: decrease'),
        ),
      ),
    );
    draw();
  },
});
