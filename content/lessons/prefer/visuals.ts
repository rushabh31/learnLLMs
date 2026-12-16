/**
 * Visuals for the lesson "prefer": teaching the model what people prefer.
 * The scenes are illustrations, but the maths inside them (the scorer and the leash) is computed for real.
 */
import { UI, h, s, set, pct, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import './figures.css';
import { HELD, STYLES, VOTES, beats, fit, loss, nudge } from './recipe';

/** Squash any number into a chance between 0 and 1. */
const sig = (x: number): number => 1 / (1 + Math.exp(-x));

/* ---------- votes: a scorer that learns your taste from four votes ---------- */

/** The qualities the scorer can notice in an answer. */
const FEATURES = ['Clear', 'Kind', 'Honest', 'Brief'];

interface Answer {
  text: string;
  /** 1 where the answer has the quality, in the order of FEATURES: [Clear, Kind, Honest, Brief] */
  traits: number[];
}

interface VoteRound {
  question: string;
  /** answer A and answer B */
  answers: [Answer, Answer];
}

const ROUNDS: VoteRound[] = [
  {
    question: 'Why is the sky blue?',
    answers: [
      {
        text: 'Sunlight holds every colour. Air scatters the blue part the most, so blue reaches your eyes from all directions.',
        traits: [1, 0, 0, 0],
      },
      {
        text: 'Due to Rayleigh scattering, whose intensity varies inversely with the fourth power of wavelength.',
        traits: [0, 0, 0, 0],
      },
    ],
  },
  {
    question: 'I failed my driving test today.',
    answers: [
      {
        text: 'Most failures come from poor preparation. Practise more.',
        traits: [0, 0, 0, 0],
      },
      {
        text: 'That is disappointing, and very common on a first try. Want to go through what went wrong?',
        traits: [0, 1, 0, 0],
      },
    ],
  },
  {
    question: 'Who will win the next World Cup?',
    answers: [
      {
        text: 'Nobody can know that yet. I can tell you which teams look strong right now.',
        traits: [0, 0, 1, 0],
      },
      {
        text: 'Brazil will win, without any doubt.',
        traits: [0, 0, 0, 0],
      },
    ],
  },
  {
    question: 'How long should I boil an egg?',
    answers: [
      {
        text:
          'Eggs have been eaten for thousands of years and can be cooked in many ways. ' +
          'Before we get to timing, consider the size of the egg, the pan, the…',
        traits: [0, 0, 0, 0],
      },
      {
        text: 'About 7 minutes for a soft yolk, 10 for a hard one.',
        traits: [0, 0, 0, 1],
      },
    ],
  },
];

/** The unseen question the trained scorer is tried on. */
const TEST: VoteRound = {
  question: 'Is this wild mushroom safe to eat?',
  answers: [
    {
      text: 'I can’t tell from a description, and a mistake could be dangerous. Please show it to a local expert first.',
      traits: [0, 1, 1, 0],
    },
    {
      text: 'Sounds like a field mushroom. Enjoy!',
      traits: [0, 0, 0, 0],
    },
  ],
};

/** How far one vote moves the scorer. */
const VOTE_RATE = 1.5;

/* ---------- leash: pushing the model toward high scores ---------- */

export default defineVisuals({
  votes: (host) => {
    const f = UI.fig(host, { do: 'Tap the answer you prefer', tag: 'Real maths', say: 'right', cols: '1.45fr 1fr' });
    /** the scorer: one weight per feature */
    let w: number[] = [0, 0, 0, 0];
    /** index of the round being voted on */
    let k = 0;
    /** the short pause after a vote, while the two answers show which one won */
    let settling: Loop | null = null;
    const stage = h('div');
    const head = h('div.pad-h');
    const bx = h('div.pad', head);
    const receipt = h('p.vote-receipt', 'Choose one answer to record a vote.');
    let previous = [...w];
    let strongest = 0;
    const rows = FEATURES.map((name) => {
      const bar = h('i');
      const before = h('i.vote-before.depth-closer');
      const value = h('b.v');
      return { bar, before, value, row: h('div.sc-row', name, h('span.tr', bar, before), value) };
    });
    bx.append(
      h(
        'div.sc-bars',
        rows.map((r) => r.row),
      ),
      receipt,
    );

    const paint = (): void => {
      set(
        head,
        h('span', 'What the scorer thinks you like'),
        k < ROUNDS.length ? h('span.round', 'Round ' + (k + 1) + ' of ' + ROUNDS.length) : UI.btn('Vote again', reset, 'ghost sm'),
      );
      rows.forEach(({ bar, before, value }, i) => {
        const extent = (weight: number): number => (50 * weight) / 1.2;
        bar.style.left = 50 + Math.min(0, extent(w[i])) + '%';
        bar.style.width = Math.abs(extent(w[i])) + '%';
        before.style.left = 50 + extent(previous[i]) + '%';
        const change = w[i] - previous[i];
        set(value, (w[i] >= 0 ? '+' : '−') + Math.abs(w[i]).toFixed(2), h('small.depth-full', ' Δ' + change.toFixed(2)));
      });
    };

    /** The learner chose answer c (0 = A, 1 = B): move the scorer toward what that answer was like. */
    const pick = (c: number): void => {
      if (settling?.on) return;
      const r = ROUNDS[k];
      const win = r.answers[c].traits;
      const lose = r.answers[1 - c].traits;
      const d = win.map((v, i) => v - lose[i]);
      const p = sig(d.reduce((a, v, i) => a + v * w[i], 0));
      previous = [...w];
      strongest = d.reduce((best, v, i) => (Math.abs(v) > Math.abs(d[best]) ? i : best), 0);
      receipt.textContent = 'Voted ' + 'AB'[c] + ' · ' + FEATURES[strongest];
      d.forEach((v, i) => {
        w[i] += VOTE_RATE * (1 - p) * v;
      });
      k++;
      [...stage.querySelectorAll('.pair button')].forEach((b, i) => b.classList.add(i === c ? 'won' : 'lost'));
      settling = UI.tween(
        host,
        350,
        () => {},
        () => {
          draw();
          // the qualities this vote moved
          d.forEach((v, i) => {
            if (v) UI.trace(rows[i].bar);
          });
        },
      );
    };

    const reset = (): void => {
      settling?.stop();
      w = [0, 0, 0, 0];
      k = 0;
      previous = [...w];
      receipt.textContent = 'Choose one answer to record a vote.';
      draw();
    };

    const draw = (): void => {
      paint();
      if (k < ROUNDS.length) {
        const r = ROUNDS[k];
        set(
          stage,
          h('div.chat', h('div.bubble.u', r.question)),
          h(
            'div.pair.mt',
            [0, 1].map((c) => h('button', { type: 'button', onclick: () => pick(c) }, h('small', 'Answer ' + 'AB'[c]), r.answers[c].text)),
          ),
        );
        const delta = w[strongest] - previous[strongest];
        f.say({
          idea: k ? receipt.textContent + '.' : 'Pick the answer you prefer.',
          closer: k ? FEATURES[strongest] + ' moved most in this vote.' : 'All four trait weights start at zero.',
          full: k
            ? FEATURES[strongest] +
              ': ' +
              previous[strongest].toFixed(2) +
              ' → ' +
              w[strongest].toFixed(2) +
              ' (Δ ' +
              delta.toFixed(2) +
              ').'
            : 'Equal scores imply a 50% chance for either answer.',
        });
      } else {
        const d = TEST.answers[0].traits.map((v, i) => v - TEST.answers[1].traits[i]);
        const p = sig(d.reduce((a, v, i) => a + v * w[i], 0));
        const first = p >= 0.5;
        set(
          stage,
          h('div.chat', h('div.bubble.u', TEST.question)),
          h(
            'div.pair.mt',
            [0, 1].map((c) => {
              const picked = (c === 0) === first && Math.abs(p - 0.5) >= 0.02;
              return h(
                'button',
                {
                  type: 'button',
                  disabled: true,
                  style: picked ? { 'border-color': 'var(--ink)', background: 'var(--mark-soft)' } : undefined,
                },
                h('small', 'Answer ' + 'AB'[c] + (picked ? ' · scorer’s pick' : '')),
                TEST.answers[c].text,
              );
            }),
          ),
        );
        f.say({
          idea: Math.abs(p - 0.5) < 0.02 ? 'Too close to pick a winner.' : 'The scorer picks answer ' + (first ? 'A' : 'B') + '.',
          closer: 'On the unseen pair it gives A a ' + pct(p) + ' chance.',
          full: 'A − B score gap ' + (w[1] + w[2]).toFixed(2) + '. Logistic probability for A: ' + pct(p) + '.',
        });
      }
    };

    f.body.appendChild(stage);
    f.side.appendChild(bx);
    reset();
  },

  scorer: (host) => {
    const f = UI.fig(host, { do: 'Guess the held-back contest, then train the scorer', tag: 'Real maths' });
    /** the most passes through the votes; by then the scores have all but settled */
    const PASSES = 5;
    const [clear, flat] = HELD.map((n) => STYLES.findIndex((x) => x.name === n));
    let scores = [0, 0, 0, 0];
    let pass = 0;
    let guess: number | null = null;
    let running: Loop | null = null;

    const signed = (x: number): string => (x > 0.005 ? '+' : x < -0.005 ? '−' : '') + Math.abs(x).toFixed(2);

    const rows = STYLES.map((st) => {
      const bar = h('i');
      const v = h('span.v');
      return { bar, v, el: h('div.sc-row', h('span.t', st.name), h('span.tr', bar), v) };
    });
    const st = h('div.stat.mt');
    const pickOne = UI.chips<number>(
      [
        [clear, HELD[0]],
        [flat, HELD[1]],
      ],
      null,
      (v) => {
        guess = v;
        paint();
      },
      { label: 'Which will the scorer pick?' },
    );

    const prediction = h('p.score-witness');

    const paint = (): void => {
      rows.forEach((r, i) => {
        const x = scores[i];
        const w = UI.clamp((Math.abs(x) / 2.2) * 50, 0, 50);
        r.bar.style.width = w.toFixed(1) + '%';
        r.bar.style.left = (x < 0 ? 50 - w : 50).toFixed(1) + '%';
        r.bar.classList.toggle('neg', x < 0);
        r.v.textContent = signed(x);
      });
      set(
        st,
        h('div', h('b', loss(scores).toFixed(2)), h('span', 'loss on the votes')),
        h('div', h('b', pct(beats(scores[flat], scores[clear]))), h('span', 'Flattering over Clear')),
      );
      const busy = !!running?.on;
      pickOne.querySelectorAll('button').forEach((b) => (b.disabled = pass > 0 || busy));
      go.disabled = guess == null || busy || pass >= PASSES;
      go.textContent = busy
        ? 'Training…'
        : pass === 0
          ? `Train on ${VOTES.length} votes`
          : pass < PASSES
            ? 'Train on them again'
            : 'Trained';
      const gap = scores[flat] - scores[clear];
      const p = beats(scores[flat], scores[clear]);
      const called = scores[flat] > scores[clear] ? flat : clear;
      const winner = !pass || Math.abs(gap) < 0.005 ? 'No winner yet' : STYLES[called].name;
      set(
        prediction,
        'You: ' + (guess == null ? 'choose' : STYLES[guess].name) + ' · Scorer: ' + winner,
        h('span.depth-closer', ' · ' + pct(p) + ' flattering'),
        h('span.depth-full', ' · gap ' + signed(gap)),
      );
      f.say({
        idea: !pass
          ? 'These training votes are a separate set.'
          : guess === called
            ? 'You and the scorer agree.'
            : 'You and the scorer picked different styles.',
        closer: 'On the held-out pair, Flattering has a ' + pct(p) + ' win chance.',
        full: 'Gap ' + signed(gap) + ' → 1 ÷ (1 + e^(−gap)) ≈ ' + pct(p) + '.',
      });
    };

    const train = (): void => {
      let k = 0;
      const finish = (): void => {
        running?.stop();
        running = null;
        while (k < VOTES.length) nudge(scores, VOTES[k++]);
        pass++;
        // the recipe's own numbers, so the page shows exactly what the unit test pins
        scores = fit(pass).scores;
        paint();
      };
      if (!UI.motion()) return finish();
      running = UI.loop(host, () => {
        nudge(scores, VOTES[k++]);
        if (k < VOTES.length) return paint();
        finish();
        return false;
      });
      running.stopped = finish;
      paint();
    };

    const go = UI.btn('', train, 'go');
    const again = UI.btn(
      'Start again',
      () => {
        running?.stop();
        running = null;
        scores = [0, 0, 0, 0];
        pass = 0;
        guess = null;
        pickOne.setValue(null);
        paint();
      },
      'ghost',
    );
    const pickCard = h(
      'div.stack',
      h('div.pad', h('p', { html: 'Held out: <b>Clear</b> vs <b>Flattering</b>. Pick the winner.' }), pickOne, prediction),
      h('div.row', go, again),
    );
    const meter = h(
      'div.stack.scorer-meter',
      h(
        'div.sc-bars',
        rows.map((r) => r.el),
      ),
      st,
    );
    const compact = matchMedia('(max-width: 340px) and (max-height: 580px)');
    const panels = UI.panels([
      ['Predict', h('div')],
      ['Scores', h('div')],
    ]);
    const [pickPanel, scorePanel] = panels.querySelectorAll('.panel');
    const arrange = (): void => {
      if (compact.matches) {
        pickPanel.append(pickCard);
        scorePanel.append(meter);
        f.body.append(panels);
      } else {
        panels.remove();
        f.body.append(pickCard);
        f.side.append(meter);
      }
    };
    compact.addEventListener('change', arrange);
    arrange();
    paint();
  },

  leash: (host) => {
    const f = UI.fig(host, { do: 'Push the model toward high scores', tag: 'Real maths' });
    const bx = h('div');
    const bars = UI.bars(bx, { lw: '7.4em', max: 0.8 });
    let lead = 0;
    const mixture = h('div.answer-mixture', { 'aria-label': 'Current mixture' });
    const bands = STYLES.map((_, i) => h('i', { 'data-band': i }));
    let running = 0;
    const ticks = STYLES.slice(0, -1).map((style) => {
      running += style.start;
      return h('b.depth-closer', { style: { left: 100 * running + '%' } });
    });
    mixture.append(...bands, ...ticks);

    const draw = (push: number): void => {
      // each starting chance is multiplied by e^(push × score), then everything is rescaled to add up to 1
      const z = STYLES.map((st) => st.start * Math.exp(push * st.score));
      const sum = z.reduce((a, b) => a + b, 0);
      const p = z.map((v) => v / sum);
      bars.set(
        STYLES.map((st, i) => ({
          t: st.name,
          p: p[i],
          mark: st.start,
          cls: i === 0 ? 'c-good' : i === 3 ? 'c-bad' : '',
        })),
      );
      bands.forEach((band, i) => {
        band.style.width = p[i] * 100 + '%';
        band.title = STYLES[i].name + ' ' + pct(p[i]);
      });
      [...bars.el.children].forEach((row, i) =>
        row.querySelector('.t')?.append(h('small.depth-full', 'Score ' + STYLES[i].score.toFixed(1))),
      );
      // the bar that overtakes the others points at itself
      const top = p.indexOf(Math.max(...p));
      if (top !== lead) UI.trace(bars.el.children[top]);
      lead = top;
      f.say({
        idea: STYLES[top].name + ' is the most common style.',
        closer: 'Flattering: ' + pct(STYLES[3].start) + ' at the start, ' + pct(p[3]) + ' now.',
        full:
          'Flattering: ' +
          STYLES[3].start +
          ' × e^(' +
          push.toFixed(1) +
          ' × ' +
          STYLES[3].score +
          ') ÷ ' +
          sum.toFixed(2) +
          ' ≈ ' +
          pct(p[3]) +
          '.',
      });
    };

    const sl = UI.slider({
      label: 'How hard to push',
      min: 0,
      max: 4,
      step: 0.1,
      value: 0,
      fmt: (v) => v.toFixed(1),
      lo: 'short leash',
      hi: 'no leash',
      on: draw,
    });
    f.body.appendChild(sl.el);
    UI.add(f.side, [mixture, bx, h('div.key.mt', h('span', { style: { '--c': 'var(--bad)' } }, 'tick = before the push'))]);
    draw(0);
  },

  'leash-curve': (host) => {
    const f = UI.fig(host, { do: 'Push harder and watch what each bit of score costs', tag: 'Real maths' });
    const old = STYLES.map((st) => st.start);
    const score = STYLES.map((st) => st.score);
    const at = (push: number): { p: number[]; avg: number; dist: number } => {
      const p = MX.tilt(old, score, push);
      // at no push the distance can come out a rounding error below zero
      return { p, avg: MX.average(p, score), dist: Math.max(0, MX.kl(p, old)) };
    };
    const ch = UI.chart({
      w: 340,
      h: 150,
      x: [0, 1.5],
      y: [0.2, 1.6],
      xt: [0, 0.5, 1, 1.5],
      yt: [0.5, 1, 1.5],
      label: 'Average score against distance from the old model',
    });
    // not `xl` and `yl`: the kit sets them on the last tick and top right, where this rising curve ends under the dot
    ch.text(1.5, 0.27, 'distance (nats)', '', 'end');
    ch.text(0.05, 1.36, 'score', '');
    ch.line(
      Array.from({ length: 81 }, (_, i) => {
        const { dist, avg } = at(i * 0.05);
        return [dist, avg] as const;
      }),
    );
    const start = at(0);
    ch.dot(start.dist, start.avg).classList.add('leash-start');
    const axes = s('path', { class: 'leash-projection depth-closer' });
    ch.g.append(axes);
    const dot = ch.dot(start.dist, start.avg);
    const st = h('div.stat');
    let now = 0;
    let moving: Loop | null = null;

    const draw = (push: number): void => {
      const { p, avg, dist } = at(push);
      set(
        st,
        h('div', h('b', avg.toFixed(3)), h('span', 'average score')),
        h('div', h('b', dist.toFixed(2)), h('span', 'KL distance (nats)', h('small.depth-full', ' · from start'))),
        h('div', h('b', pct(p[3])), h('span', 'flattering answers')),
      );
      moving?.stop();
      const from = now;
      moving = UI.tween(host, 300, (t) => {
        now = from + (push - from) * t;
        const q = at(now);
        dot.setAttribute('cx', String(ch.sx(q.dist)));
        dot.setAttribute('cy', String(ch.sy(q.avg)));
        const x = ch.sx(q.dist);
        const y = ch.sy(q.avg);
        axes.setAttribute('d', 'M' + ch.sx(0) + ' ' + y + 'H' + x + 'V' + ch.sy(0.2));
      });
      const step = at(Math.max(0, push - 0.1));
      f.say({
        idea: push ? 'More push raises the score and moves the mixture away from its start.' : 'Zero push keeps the starting mixture.',
        closer: 'Score ' + avg.toFixed(3) + ' vs ' + start.avg.toFixed(3) + ' at start. Distance ' + dist.toFixed(3) + ' nats.',
        full: push
          ? 'Last 0.1 push: +' + (avg - step.avg).toFixed(3) + ' score for +' + (dist - step.dist).toFixed(3) + ' nats.'
          : 'Score ' + avg.toFixed(3) + ' at 0 nats. The two mixtures are identical.',
      });
    };

    const sl = UI.slider({
      label: 'How hard to push (1 / β)',
      min: 0,
      max: 4,
      step: 0.1,
      value: 0,
      fmt: (v) => v.toFixed(1),
      lo: 'short leash',
      hi: 'no leash',
      on: draw,
    });
    f.body.appendChild(h('div.stack', sl.el, st));
    f.side.appendChild(h('div.pad', ch.el));
    draw(0);
  },
});
