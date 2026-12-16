/**
 * Visuals for the lesson "reason": teaching the model to think before it answers.
 * 'scratch' is an illustration; the reward rule inside 'rl' is computed for real.
 */
import * as LM from '@/model/engine';
import { UI, h, set, pct, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { model } from '@/visuals/shared';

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
    const out = h('div.pad');

    const draw = (): void => {
      if (mode === 'fast') {
        set(
          out,
          h('div.pad-h', 'The model writes'),
          h(
            'div.story',
            { style: { 'font-size': '16px' } },
            mark(SCRATCH.fastAnswer),
            ' ',
            h('b', { style: { color: 'color-mix(in oklab, var(--bad) 80%, var(--ink))' } }, '✗'),
          ),
        );
        f.say(
          'Wrong. With one guess the model grabbed the two numbers it could see, 14 and 7, and multiplied them. ' +
            'The step in between, from asleep to awake, had nowhere to happen.',
        );
        return;
      }
      const uses = WORKING[k].uses;
      const lines = WORKING.slice(0, k + 1).map((st, i) => {
        const underlined = uses.includes(i) ? { style: { 'box-shadow': 'inset 0 -2px 0 var(--ink)', 'font-weight': '700' } } : null;
        return h(
          'div',
          i === k ? { cls: 'now' } : null,
          i === k ? mark(st.text) : h('span', underlined, st.text),
          i === 4 && k === 4 ? [' ', h('b', { style: { color: 'color-mix(in oklab, var(--good) 80%, var(--ink))' } }, '✓')] : null,
        );
      });
      const nextStep = (): void => {
        k++;
        draw();
      };
      const again = (): void => {
        k = 0;
        draw();
      };
      set(
        out,
        h('div.pad-h', h('span', 'The model writes its working'), h('span', k + 1 + ' of ' + WORKING.length)),
        h('div.story', { style: { 'font-size': '14.5px', 'line-height': '1.6' } }, lines),
        k < WORKING.length - 1
          ? h('div.mt', UI.btn('Write the next step', nextStep, 'go'))
          : h('div.mt', UI.btn('Watch again', again, 'ghost sm')),
      );
      f.say(
        k === 0
          ? 'It starts with something it knows. This line is now part of the text, so the next guess can look back at it.'
          : k === 4
            ? 'Correct. Every line was an easy next-token guess, and every line became something later lines could look back at. ' +
              'Long reasoning is many small guesses in a row.'
            : uses.length
              ? 'The yellow line is new. To write it, attention looked back at the <b>underlined</b> working above. ' +
                'Without those lines on the page, there would be nothing to look at.'
              : 'Another fact it knows, written down so it can be used in a moment.',
      );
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
    UI.add(f.body, [h('div.chat', h('div.bubble.u', SCRATCH.question)), h('div.mt', choose)]);
    f.side.appendChild(out);
    draw();
  },

  rl: (host) => {
    const f = UI.fig(host, { do: 'Let it try, mark the answers, reinforce', tag: 'Real maths', cols: '1.3fr 1fr' });
    /** the attempts turning over, one by one, before the bars move */
    let marking: Loop | null = null;
    /** one score per strategy; softmax turns them into chances */
    let z: number[] = [];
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
          cls: i === 0 ? 'c-bad' : i === 2 ? 'c-good' : '',
        })),
      );
      set(
        st,
        h('div', h('b', rounds), h('span', 'rounds')),
        h('div', h('b', total ? Math.round((right / total) * 100) + '%' : '–'), h('span', 'correct so far')),
        h('div', h('b', last == null ? '–' : last + ' of 8'), h('span', 'correct this round')),
      );
      f.say(
        rounds === 0
          ? 'The model starts out lazy: it guesses straight away ' +
              pct(p[0]) +
              ' of the time, and that is right only about 1 time in 7. Press <b>Run 8 attempts</b>.'
          : p[2] > 0.6
            ? 'It has taught itself to work in steps and check, ' +
              pct(p[2]) +
              ' of the time. Nobody showed it how. Only the final answers were marked, and what worked was reinforced.'
            : p[1] > 0.6 && rounds > 6
              ? 'It has settled on working in steps, right about 7 times in 10. ' +
                'It has hardly tried checking, so it has not found out that is better. Keep going.'
              : p[0] < 0.4
                ? 'Guessing is fading. Attempts that used steps were right more often than average, so those habits grew.'
                : 'Each ✓ makes whatever that attempt did a little more likely, and each ✗ a little less. Keep going.',
      );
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
            ? h('div.try.' + (r.rew[i] ? 'y' : 'n'), h('b', r.rew[i] ? '✓' : '✗'), STRATEGIES[a].short)
            : h('div.try', h('b', '·'), STRATEGIES[a].short),
        ),
      );
    };

    /** Run n rounds (n is at least 1) and show the last one. */
    const run = (n: number): void => {
      let r = round();
      for (let i = 1; i < n; i++) r = round();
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
      rng = LM.rng(21);
      rounds = 0;
      right = 0;
      total = 0;
      set(
        tries,
        Array.from({ length: ATTEMPTS }, () => h('div.try', h('b', '·'), '–')),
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

  'pg-nudge': (host) => {
    const f = UI.fig(host, { do: 'The checker rewards only “sofa”. Pick what the model tried', tag: 'real' });
    const p = model().next('the cat sat on the');
    const J = p[LM.id.sofa];
    const bx = h('div');
    const bars = UI.bars(bx, { max: 0.8 });
    let tried = 'sofa';
    let baseline: 'avg' | 'none' = 'avg';

    const signed = (x: number): string => (x > 0.005 ? '+' : x < -0.005 ? '−' : '') + Math.abs(x).toFixed(2);

    const draw = (): void => {
      const hit = tried === 'sofa';
      const nudge = MX.pgNudge(p, LM.id[tried], hit ? 1 : 0, baseline === 'avg' ? J : 0);
      bars.set(
        ['mat', 'sofa', 'chair', 'floor', 'box'].map((w) => {
          const x = nudge[LM.id[w]];
          return { t: w, p: Math.abs(x), v: signed(x), cls: x > 0.005 ? 'c-good' : x < -0.005 ? 'c-bad' : 'off' };
        }),
      );
      const sofa = nudge[LM.id.sofa].toFixed(2);
      f.say(
        hit
          ? baseline === 'avg'
            ? 'It said <b>sofa</b> and was rewarded: ' +
              (1 - J).toFixed(2) +
              ' better than average. Sofa’s score rises by <b>' +
              sofa +
              '</b>, and every other word falls in proportion to its chance.'
            : 'It said <b>sofa</b> and was rewarded. With no baseline the whole reward counts, so the nudge is larger: <b>+' +
              sofa +
              '</b> for sofa.'
          : baseline === 'avg'
            ? 'It said <b>' +
              tried +
              '</b> and earned nothing: ' +
              J.toFixed(2) +
              ' worse than average. So ' +
              tried +
              ' is pushed down by <b>' +
              Math.abs(nudge[LM.id[tried]]).toFixed(2) +
              '</b>, and sofa still gains <b>' +
              sofa +
              '</b>.'
            : 'It said <b>' +
              tried +
              '</b> and earned nothing. Without a baseline, a reward of 0 means a nudge of 0: this attempt teaches nothing.',
      );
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
          h('span', { style: { '--c': 'var(--good)' } }, 'score goes up'),
          h('span', { style: { '--c': 'var(--bad)' } }, 'score goes down'),
        ),
      ),
    );
    draw();
  },
});
