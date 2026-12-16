/**
 * Visuals for the lesson "search" (Thinking longer). The real figures ask the shipped model through recipe.ts, which
 * the unit test runs too. 'search-tree' is a drawing.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { words } from '@/visuals/shared';
import './figures.css';
import * as S from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';
/** A chance that is nearly certain is not shown as certain. */
const share = (x: number): string => (x > 0.99 && x < 1 ? 'over 99%' : pct(x));
const stat = (value: string | number, what: string): HTMLElement => h('div', h('b', value), h('span', what));

export default defineVisuals({
  /* Ask a careless model n times and count the answers. */
  'search-votes': (host) => {
    const f = UI.fig(host, { do: 'Guess, then hold a vote', tag: 'real', say: 'right' });
    const COLS = ['mat', 'sofa', 'chair', 'floor', 'box'];
    let n = 33;
    let rng = LM.rng(S.VOTE.seed);
    let drawn: number[] = [];
    let won: number | null = null;
    let loop: Loop | null = null;
    const tally = new Map<number, { held: number; mat: number }>();
    const cols = [...COLS, 'other'].map((w) => h('div', h('b'), h('span', h('i')), h('small', w)));
    const box = h('div.cols6', { role: 'img' }, cols);
    const st = h('div.stat');
    const word = (id: number): string => LM.vocab[id];

    const draw = (): void => {
      const counts = new Array<number>(cols.length).fill(0);
      for (const a of drawn) {
        const k = COLS.indexOf(word(a));
        counts[k < 0 ? COLS.length : k]++;
      }
      const top = Math.max(8, ...counts);
      cols.forEach((c, k) => {
        c.firstElementChild!.textContent = String(counts[k]);
        (c.children[1].firstElementChild as HTMLElement).style.height = ((counts[k] / top) * 100).toFixed(1) + '%';
        const mine = won != null && (k < COLS.length ? word(won) === COLS[k] : !COLS.includes(word(won)));
        c.classList.toggle('win', mine);
      });
      box.setAttribute(
        'aria-label',
        'Answers so far: ' +
          [...COLS, 'other words'].map((w, k) => `${w} ${counts[k]}`).join(', ') +
          (won != null ? `. ${word(won)} wins.` : ''),
      );
      const t = tally.get(n);
      set(
        st,
        stat(t?.held ?? 0, 'votes held'),
        stat(t ? `${t.mat} (${pct(t.mat / t.held)})` : 0, 'won by mat'),
        stat(t ? pct(S.matWins(n)) : '?', 'mat wins, over many runs'),
      );
    };

    const count = (answers: readonly number[]): number => {
      const w = S.winner(answers);
      const t = tally.get(n) ?? { held: 0, mat: 0 };
      tally.set(n, { held: t.held + 1, mat: t.mat + (w === LM.id.mat ? 1 : 0) });
      return w;
    };

    const finish = (): void => {
      loop?.stop();
      loop = null;
      won = count(drawn);
      go.disabled = false;
      go.textContent = 'Hold a vote';
      draw();
      const mats = drawn.filter((a) => a === LM.id.mat).length;
      const long = S.matWins(n);
      const times = `${b(mats)} ${mats === 1 ? 'time' : 'times'}`;
      f.say(
        n === 1
          ? `One answer: ${b(word(won))}. Alone, an answer is mat ${b(pct(long))} of the time.`
          : won === LM.id.mat
            ? `${n} answers: mat ${times}. Mat wins the vote. Over many runs a vote of ${n} is right ${b(pct(long))} of the time.`
            : `This vote went to ${b(word(won))}, with mat ${times}. It happens: about ${b(Math.round((1 - long) * 100))} times in 100 with ${n} answers.`,
      );
    };

    const clear = (): void => {
      loop?.stop();
      loop = null;
      drawn = [];
      won = null;
      go.disabled = false;
      go.textContent = 'Hold a vote';
      draw();
    };

    const go = UI.btn(
      'Hold a vote',
      () => {
        clear();
        const all = S.answers(n, rng);
        if (!UI.motion() || n === 1) {
          drawn = all;
          return finish();
        }
        go.disabled = true;
        go.textContent = 'Counting…';
        let frame = 0;
        loop = UI.loop(host, () => {
          if (frame++ % 2) return true;
          drawn = all.slice(0, drawn.length + 1);
          if (drawn.length < n) {
            draw();
            return true;
          }
          finish();
          return false;
        });
        loop.stopped = clear;
      },
      'go sm',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        UI.toks(words('cat', 'sat'), { blank: '?' }),
        UI.chips<number>(
          S.VOTE.sizes,
          n,
          (v) => {
            n = v;
            clear();
            f.say(`${n === 1 ? 'One answer' : `${b(n)} answers`} per vote. Guess how often mat will win, then hold one.`);
          },
          { label: 'Answers per vote' },
        ),
        h(
          'div.row',
          go,
          UI.btn(
            'Hold 100 votes',
            () => {
              clear();
              let mats = 0;
              for (let k = 0; k < 100; k++) {
                drawn = S.answers(n, rng);
                won = count(drawn);
                if (won === LM.id.mat) mats++;
              }
              draw();
              f.say(`Of your ${b(100)} votes of ${b(n)}, mat won ${b(mats)}. The columns show the last one.`);
            },
            'ghost sm',
          ),
        ),
        box,
      ),
    ]);
    f.side.appendChild(st);
    rng = LM.rng(S.VOTE.seed + 1);
    draw();
    f.say(
      `At temperature ${S.VOTE.temp} a single answer is mat ${b(pct(S.matWins(1)))} of the time. Pick how many answers to count, and guess before you press.`,
    );
  },

  /* Let the model write until a checker says yes. */
  'search-best': (host) => {
    const f = UI.fig(host, { do: 'Let the model try until the checker says yes', tag: 'real', say: 'right' });
    const rng = LM.rng(S.WILD.seed);
    let allowed = 1;
    const tally = new Map<number, { runs: number; ok: number }>();
    const list = h('ol.written');
    const st = h('div.stat');

    const show = (tries: readonly string[]): void => {
      set(
        list,
        tries.map((t) =>
          h(
            'li' + (S.passes(t) ? '.kept' : ''),
            h('code', t),
            h('span', { role: 'img', 'aria-label': S.passes(t) ? 'a real sentence, kept' : 'not in the library' }, S.passes(t) ? '✓' : '✗'),
          ),
        ),
      );
    };
    const draw = (): void => {
      const t = tally.get(allowed);
      set(
        st,
        stat(t?.runs ?? 0, 'runs'),
        stat(t?.ok ?? 0, 'ended with a real sentence'),
        stat(t ? share(S.anyOf(S.passRate(), allowed)) : '?', 'over many runs'),
      );
    };
    const count = (tries: readonly string[]): boolean => {
      const ok = S.passes(tries[tries.length - 1]);
      const t = tally.get(allowed) ?? { runs: 0, ok: 0 };
      tally.set(allowed, { runs: t.runs + 1, ok: t.ok + (ok ? 1 : 0) });
      return ok;
    };

    UI.add(f.body, [
      h(
        'div.stack',
        h('div.pad-h', 'Tries allowed'),
        UI.chips<number>(
          S.WILD.allowed,
          allowed,
          (v) => {
            allowed = v;
            show([]);
            draw();
            f.say(`Up to ${b(v)} ${v === 1 ? 'try' : 'tries'}. Press Write.`);
          },
          { label: 'Tries allowed' },
        ),
        h(
          'div.row',
          UI.btn(
            'Write',
            () => {
              const tries = S.attempt(allowed, rng);
              show(tries);
              const ok = count(tries);
              draw();
              const often = b(share(S.anyOf(S.passRate(), allowed)));
              f.say(
                ok
                  ? `Kept try ${b(tries.length)}. With ${allowed} ${allowed === 1 ? 'try' : 'tries'} allowed, a real sentence comes out ${often} of the time.`
                  : allowed === 1
                    ? `Not a sentence from the library, and with one try that is the answer you get. One try works ${often} of the time.`
                    : `All ${b(allowed)} failed. It happens: with ${allowed} tries a real sentence still comes out ${often} of the time.`,
              );
            },
            'go sm',
          ),
          UI.btn(
            'Run 100 times',
            () => {
              let ok = 0;
              let tries: string[] = [];
              for (let k = 0; k < 100; k++) {
                tries = S.attempt(allowed, rng);
                if (count(tries)) ok++;
              }
              show(tries);
              draw();
              f.say(
                `${b(ok)} of your 100 runs ended with a real sentence. The model is the same. What helps is that something can say no.`,
              );
            },
            'ghost sm',
          ),
        ),
        list,
      ),
    ]);
    f.side.appendChild(st);
    draw();
    f.say(`At temperature ${S.WILD.temp} the model babbles. Press ${b('Write')} and see whether its first sentence is a real one.`);
  },

  /* A drawing of search with a step scorer. The scores are made up. */
  'search-tree': (host) => {
    const f = UI.fig(host, { do: 'Grow the tree a level at a time', tag: 'sketch' });
    interface Node {
      x: number;
      from: number | null;
      score: string;
    }
    /** Three levels of four steps each. `from` is the parent's place in the level above. */
    const levels: Node[][] = [
      [
        { x: 45, from: null, score: '0.8' },
        { x: 122, from: null, score: '0.3' },
        { x: 198, from: null, score: '0.6' },
        { x: 275, from: null, score: '0.2' },
      ],
      [
        { x: 45, from: 0, score: '0.7' },
        { x: 122, from: 0, score: '0.4' },
        { x: 198, from: 2, score: '0.9' },
        { x: 275, from: 2, score: '0.5' },
      ],
      [
        { x: 45, from: 0, score: '0.6' },
        { x: 122, from: 0, score: '0.3' },
        { x: 198, from: 2, score: '0.95' },
        { x: 275, from: 2, score: '0.5' },
      ],
    ];
    const kept = [[0, 2], [0, 2], [2]];
    const path = [2, 2, 2];
    let step = 0;
    const svg = s('svg', { viewBox: '0 0 320 232', width: '100%', role: 'img' });
    const y = (l: number): number => 62 + l * 66;

    const draw = (): void => {
      const kids: SVGElement[] = [
        s('rect', { x: 90, y: 2, width: 140, height: 28, rx: 14, class: 'node' }),
        s('text', { x: 160, y: 21, 'text-anchor': 'middle' }, 'the problem'),
      ];
      levels.slice(0, step).forEach((row, l) => {
        row.forEach((nd, i) => {
          const chosen = step === 3 && path[l] === i;
          const cls = chosen ? 'node path' : kept[l].includes(i) ? 'node keep' : 'node drop';
          const px = nd.from == null ? 160 : levels[l - 1][nd.from].x;
          const py = nd.from == null ? 30 : y(l - 1) + 15;
          kids.push(
            s('line', { x1: px, y1: py, x2: nd.x, y2: y(l) - 15, class: chosen ? 'edge path' : 'edge' }),
            s('rect', { x: nd.x - 30, y: y(l) - 15, width: 60, height: 30, rx: 12, class: cls }),
            s('text', { x: nd.x, y: y(l) + 4.5, 'text-anchor': 'middle', class: cls }, nd.score),
          );
        });
      });
      set(svg, kids);
      svg.setAttribute(
        'aria-label',
        step === 0
          ? 'A problem, with no steps written yet'
          : `A tree of ${step * 4} written steps with made-up scores. Weak steps have a dashed outline.`,
      );
      f.say(
        [
          'A problem that takes three steps to solve. Press <b>Next step</b>.',
          'Four first steps, each given a score by a second model. The two weakest are dropped before any more work is spent on them.',
          'Only the two strong steps are built on: two next steps from each, scored again. Again the two weakest are dropped.',
          'One path is left. <b>Twelve</b> steps were written and only <b>four</b> were built on. A drawing of the idea: these scores are made up.',
        ][step],
      );
      go.disabled = step === 3;
    };

    const go = UI.btn(
      'Next step',
      () => {
        step = Math.min(3, step + 1);
        draw();
      },
      'go sm',
    );
    UI.add(f.body, [
      h(
        'div.row',
        go,
        UI.btn(
          'Start again',
          () => {
            step = 0;
            draw();
          },
          'ghost sm',
        ),
      ),
    ]);
    f.side.appendChild(svg);
    draw();
  },

  /* More tries against a checker that sometimes passes a wrong answer. */
  'search-cost': (host) => {
    const f = UI.fig(host, { do: 'Slide the tries and the checker’s mistakes', tag: 'Real maths', say: 'right' });
    const p = S.passRate();
    const MAX = 16;
    const c = UI.chart({
      w: 320,
      h: 140,
      x: [1, MAX],
      y: [0.5, 1],
      yt: [0.5, 0.75, 1],
      yf: (t) => t * 100 + '%',
      xt: [1, 4, 8, 12],
      xl: 'tries',
      label: 'The chance that an answer is kept, and that a right answer is kept, against the number of tries',
    });
    const legend = h('div.legend');
    const dash = ['5 4', ''];

    const draw = (): void => {
      const n = tries.value;
      const wrong = err.value / 100;
      const at = (k: number): { kept: number; right: number } => S.withChecker(p, 1, wrong, k);
      c.clear();
      (['kept', 'right'] as const).forEach((key, i) => {
        const line = c.line(Array.from({ length: MAX }, (_, k) => [k + 1, at(k + 1)[key]] as const));
        line.setAttribute('style', `stroke: var(--deep); stroke-width: 2; fill: none; stroke-dasharray: ${dash[i]}`);
      });
      c.dot(n, at(n).right, 5);
      set(
        legend,
        (['an answer is kept', 'a right answer is kept'] as const).map((label, i) =>
          h(
            'span',
            s(
              'svg',
              { viewBox: '0 0 26 6', width: 26, height: 6, 'aria-hidden': 'true' },
              s('line', { x1: 0, x2: 26, y1: 3, y2: 3, stroke: 'var(--deep)', 'stroke-width': 2, 'stroke-dasharray': dash[i] || null }),
            ),
            label,
          ),
        ),
      );
      f.say(
        wrong === 0
          ? `A perfect checker: ${b(n)} ${n === 1 ? 'try gives' : 'tries give'} a right answer ${b(pct(at(n).right))} of the time, at ${b(n + ' ×')} the cost.`
          : `The checker lets ${b(err.value + '%')} of wrong answers through. However many tries you pay for, a right answer comes out at most ${b(pct(S.rightOfKept(p, 1, wrong)))} of the time.`,
      );
    };

    const tries = UI.slider({ label: 'Tries', min: 1, max: MAX, step: 1, value: 4, on: () => draw() });
    const err = UI.slider({
      label: 'It passes a wrong answer',
      min: 0,
      max: 30,
      step: 5,
      value: 10,
      fmt: (v) => v + '%',
      on: () => draw(),
    });
    UI.add(f.body, [h('div.stack', h('p.note', `One try is right ${pct(p)} of the time.`), tries.el, err.el)]);
    f.side.appendChild(h('div', c.el, legend));
    draw();
  },
});
