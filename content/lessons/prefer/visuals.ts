/**
 * Visuals for the lesson "prefer": teaching the model what people prefer.
 * The scenes are illustrations, but the maths inside them (the scorer and the leash) is computed for real.
 */
import { UI, h, set, pct } from '@/ui';
import { defineVisuals } from '@/visuals/define';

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

interface Style {
  name: string;
  /** chance of this kind of answer after chat training, before any push */
  start: number;
  /** what the scorer gives this kind of answer */
  score: number;
}

const STYLES: Style[] = [
  { name: 'Clear', start: 0.35, score: 1.0 },
  { name: 'Rambling', start: 0.25, score: -0.5 },
  { name: 'Curt', start: 0.3, score: -0.2 },
  { name: 'Flattering', start: 0.1, score: 1.6 },
];

export default defineVisuals({
  votes: (host) => {
    const f = UI.fig(host, { do: 'Tap the answer you prefer', tag: 'Real maths' });
    /** the scorer: one weight per feature */
    let w: number[] = [0, 0, 0, 0];
    /** index of the round being voted on */
    let k = 0;
    const stage = h('div');
    const bx = h('div.pad.mt');
    UI.add(bx, [h('div.pad-h', 'What the scorer thinks you like')]);
    const bars = UI.bars(bx, { lw: '4.4em', max: 1.2 });

    const paint = (): void => {
      bars.set(
        FEATURES.map((n, i) => ({
          t: n,
          p: Math.abs(w[i]),
          v: (w[i] > 0 ? '+' : w[i] < 0 ? '−' : '') + Math.abs(w[i]).toFixed(2),
          cls: w[i] > 0 ? 'c-good' : w[i] < 0 ? 'c-bad' : 'off',
        })),
      );
    };

    /** The learner chose answer c (0 = A, 1 = B): move the scorer toward what that answer was like. */
    const pick = (c: number): void => {
      const r = ROUNDS[k];
      const win = r.answers[c].traits;
      const lose = r.answers[1 - c].traits;
      const d = win.map((v, i) => v - lose[i]);
      const p = sig(d.reduce((a, v, i) => a + v * w[i], 0));
      d.forEach((v, i) => {
        w[i] += VOTE_RATE * (1 - p) * v;
      });
      k++;
      draw();
    };

    const reset = (): void => {
      w = [0, 0, 0, 0];
      k = 0;
      draw();
    };

    const draw = (): void => {
      paint();
      if (k < ROUNDS.length) {
        const r = ROUNDS[k];
        set(
          stage,
          h('div.row.sp', h('span.note', 'Round ' + (k + 1) + ' of ' + ROUNDS.length)),
          h('div.chat.mt', h('div.bubble.u', r.question)),
          h(
            'div.pair.mt',
            [0, 1].map((c) => h('button', { type: 'button', onclick: () => pick(c) }, h('small', 'Answer ' + 'AB'[c]), r.answers[c].text)),
          ),
        );
        f.say(
          k === 0
            ? 'You never have to say <i>why</i>. Just pick. The scorer below starts knowing nothing.'
            : 'One vote, one small update. The scorer compares what the two answers were like and moves toward the kind you chose.',
        );
      } else {
        const d = TEST.answers[0].traits.map((v, i) => v - TEST.answers[1].traits[i]);
        const p = sig(d.reduce((a, v, i) => a + v * w[i], 0));
        const first = p >= 0.5;
        set(
          stage,
          h('div.row.sp', h('span.note', 'A question it has never seen'), UI.btn('Vote again', reset, 'ghost sm')),
          h('div.chat.mt', h('div.bubble.u', TEST.question)),
          h(
            'div.pair.mt',
            [0, 1].map((c) => {
              const picked = (c === 0) === first;
              return h(
                'button',
                {
                  type: 'button',
                  disabled: true,
                  style: picked ? { 'border-color': 'var(--ink)', background: 'rgb(var(--mark-rgb) / .45)' } : undefined,
                },
                h('small', 'Answer ' + 'AB'[c] + (picked ? ' · scorer’s pick' : '')),
                TEST.answers[c].text,
              );
            }),
          ),
        );
        f.say(
          Math.abs(p - 0.5) < 0.02
            ? 'From your four votes the scorer cannot tell these two apart. With thousands of votes it could.'
            : 'From only four votes, the scorer predicts you would prefer <b>answer ' +
                (first ? 'A' : 'B') +
                '</b>, ' +
                pct(first ? p : 1 - p) +
                ' sure. ' +
                (first
                  ? 'It has picked up that you value care and honesty.'
                  : 'Your votes taught it to prefer the breezy answer, even though it could get someone hurt. ' +
                    'A scorer learns the taste of whoever votes, good or bad.') +
                ' Real scorers learn from a great many votes by a great many people.',
        );
      }
    };

    UI.add(f.body, [stage, bx]);
    reset();
  },

  leash: (host) => {
    const f = UI.fig(host, { do: 'Push the model toward high scores', tag: 'Real maths' });
    const bx = h('div.mt2');
    const bars = UI.bars(bx, { lw: '7.4em', max: 0.8 });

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
      f.say(
        push < 0.25
          ? 'No push: the model answers the way it did after chat training. The ticks mark these starting chances. ' +
              'The scorer rates <b>Flattering</b> highest of all, because voters often liked being agreed with. That is its blind spot.'
          : p[3] < 0.3
            ? 'A gentle push helps: rambling and curt answers fade, and clear answers grow to <b>' +
              pct(p[0]) +
              '</b>. This is the sweet spot.'
            : p[3] < p[0]
              ? 'Clear answers have stopped growing, and flattery is climbing fast: <b>' +
                pct(p[3]) +
                '</b>. The model is starting to find the scorer’s blind spot.'
              : 'Too hard. <b>' +
                pct(p[3]) +
                '</b> of answers now flatter you, because that is what scores best. The model is no longer serving people. ' +
                'It is gaming the scorer. A short leash prevents this.',
      );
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
    UI.add(f.body, [sl.el, bx, h('div.key.mt', h('span', { style: { '--c': 'var(--bad)' } }, 'tick = before the push'))]);
    draw(0);
  },
});
