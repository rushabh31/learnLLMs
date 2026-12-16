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
    const winner = h('div.search-winner');
    const box = h('div.cols6', { role: 'img' }, cols);
    const st = h('div.stat', { cls: 'depth-closer' });
    const cost = h('b.scientist-value', { cls: 'depth-full' });
    const word = (id: number): string => LM.vocab[id];

    const draw = (): void => {
      const counts = new Array<number>(cols.length).fill(0);
      for (const a of drawn) {
        const k = COLS.indexOf(word(a));
        counts[k < 0 ? COLS.length : k]++;
      }
      const top = Math.max(8, ...counts);
      winner.textContent = won == null ? 'Count the answers' : `Winner · ${word(won)}`;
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
      cost.textContent = `${n} generations per vote · reference ${pct(S.matWins(n))}`;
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

    const report = (batch?: number): void => {
      const t = tally.get(n);
      f.say({
        idea: won == null ? 'A vote counts each distinct ending.' : `${word(won)} wins this tally.`,
        closer:
          batch == null
            ? `Mat won ${t?.mat ?? 0} of ${t?.held ?? 0} votes so far.`
            : `This batch: ${batch} mat wins in 100 votes. The stacks show the last tally.`,
        full: `${n} model answers per vote. ${t ? pct(t.mat / t.held) : 'No observed rate yet'} versus ${pct(S.matWins(n))} reference mat wins.`,
      });
    };
    const finish = (): void => {
      loop?.stop();
      loop = null;
      won = count(drawn);
      go.disabled = false;
      go.textContent = 'Hold a vote';
      draw();
      report();
      UI.trace(winner);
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
              report(mats);
              UI.trace(winner);
            },
            'ghost sm',
          ),
        ),
        winner,
        box,
      ),
    ]);
    UI.add(f.side, [st, cost]);
    rng = LM.rng(S.VOTE.seed + 1);
    draw();
    report();
  },

  /* Let the model write until a checker says yes. */
  'search-best': (host) => {
    const f = UI.fig(host, { do: 'Let the model try until the checker says yes', tag: 'real', say: 'right' });
    const rng = LM.rng(S.WILD.seed);
    let allowed = 1;
    const tally = new Map<number, { runs: number; ok: number }>();
    const list = h('ol.written');
    const slots = h('div.search-attempts');
    const st = h('div.stat', { cls: 'depth-closer' });
    const oddsKey = h('b.scientist-value', { cls: 'depth-full' });
    const context = h('div.note');

    const show = (tries: readonly string[]): void => {
      set(
        slots,
        Array.from({ length: allowed }, (_, i) =>
          h(
            'span',
            { 'aria-label': i >= tries.length ? 'Unused attempt' : S.passes(tries[i]) ? 'Matched' : 'Failed' },
            i >= tries.length ? '·' : S.passes(tries[i]) ? '✓' : '×',
          ),
        ),
      );

      set(
        list,
        tries.map((t) =>
          h(
            'li' + (S.passes(t) ? '.kept' : ''),
            h('code', t),
            h('span', { role: 'img', 'aria-label': S.passes(t) ? 'library match, kept' : 'not in the library' }, S.passes(t) ? '✓' : '✗'),
          ),
        ),
      );
    };
    const draw = (): void => {
      const t = tally.get(allowed);
      oddsKey.textContent = `Independent-match chance · ${share(S.anyOf(S.passRate(), allowed))}`;
      set(
        st,
        stat(t?.runs ?? 0, 'runs'),
        stat(t?.ok ?? 0, 'found a library match'),
        stat(t ? share(S.anyOf(S.passRate(), allowed)) : '?', 'over many runs'),
      );
    };
    const report = (tries: readonly string[], ok: boolean, batch?: number): void => {
      const p = S.passRate();
      context.textContent = batch == null ? '' : 'Showing the last of 100 runs.';
      f.say({
        idea: ok ? `The checker kept attempt ${tries.length}.` : 'No attempted sentence matched the library.',
        closer: batch == null ? `Used ${tries.length} of ${allowed} attempts.` : `${batch} of 100 runs found a library match.`,
        full: `Independent tries with p ≈ ${pct(p)}: 1 − (1 − p)^${allowed} ≈ ${share(S.anyOf(p, allowed))} chance of any match.`,
      });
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
            context.textContent = '';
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
              report(tries, ok);
              UI.trace(slots);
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
              report(tries, S.passes(tries[tries.length - 1]), ok);
              UI.trace(slots);
            },
            'ghost sm',
          ),
        ),
        slots,
        context,
        list,
      ),
    ]);
    UI.add(f.side, [st, oddsKey]);
    show([]);
    draw();
    f.say({
      idea: 'Write to try for a match in the library.',
      closer: 'An attempt is used only while the checker is still looking.',
      full: `Individual attempts sample the same model at temperature ${S.WILD.temp}.`,
    });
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
    const breadth = h('b.scientist-value', { cls: 'depth-closer' });
    const cut = h('b.scientist-value', { cls: 'depth-full' });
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
            s('line', {
              x1: px,
              y1: py,
              x2: nd.x,
              y2: y(l) - 15,
              class: (chosen ? 'edge path' : 'edge') + (l === step - 1 ? ' new-edge' : ''),
            }),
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
      const ranked = step ? levels[step - 1].map((n) => Number(n.score)).sort((a, z) => z - a) : [];
      const keep = step ? kept[step - 1].length : 0;
      breadth.textContent = step ? `Level ${step} · ${keep}/4 survive` : 'Four candidates per level';
      cut.textContent = step ? `Cut: ${ranked[keep - 1]} vs ${ranked[keep]}` : 'Keep two until the final level';
      f.say({
        idea: step ? 'Dashed branches stop. Solid branches survive this level.' : 'Grow candidate paths from the starting point.',
        closer: step ? `This level generates 4 branches and keeps ${keep}.` : 'Four candidates will be scored at each level.',
        full: step
          ? `Last kept: ${ranked[keep - 1]}. First cut: ${ranked[keep]}. These scores illustrate the rule.`
          : 'Keep the top two in each intermediate level, then retain the best complete path.',
      });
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
    UI.add(f.side, [svg, breadth, cut]);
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
    const selected = h('b.scientist-value', { cls: 'depth-closer' });
    const ceiling = h('b.scientist-value', { cls: 'depth-full' });
    const dash = ['5 4', ''];

    const draw = (): void => {
      const n = tries.value;
      const wrong = err.value / 100;
      const at = (k: number): { kept: number; right: number } => S.withChecker(p, 1, wrong, k);
      c.clear();
      (wrong ? (['kept', 'right'] as const) : (['right'] as const)).forEach((key) => {
        const i = key === 'kept' ? 0 : 1;
        const line = c.line(Array.from({ length: MAX }, (_, k) => [k + 1, at(k + 1)[key]] as const));
        line.setAttribute('style', `stroke: var(--deep); stroke-width: 2; fill: none; stroke-dasharray: ${dash[i]}`);
      });
      selected.textContent = `Acceptance gap · ${pct(at(n).kept - at(n).right)}`;
      ceiling.textContent = `Ceiling · ${pct(S.rightOfKept(p, 1, wrong))}`;
      const x = c.sx(n);
      c.g.appendChild(s('line', { x1: x, x2: x, y1: c.sy(at(n).kept), y2: c.sy(at(n).right), stroke: 'var(--fill)', 'stroke-width': 8 }));
      c.dot(n, at(n).right, 4);
      if (wrong) {
        const keptDot = c.dot(n, at(n).kept, 4);
        keptDot.style.fill = 'var(--card)';
      }
      set(
        legend,
        (['Accepted', 'Correct and accepted'] as const).map((label, i) =>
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
      f.say({
        idea: wrong
          ? 'The gap between the curves is the chance of keeping a wrong answer.'
          : 'The curves coincide. Every accepted answer is correct.',
        closer: `At ${n} tries: ${pct(at(n).kept)} accepted, ${pct(at(n).right)} correct and accepted.`,
        full: `Wrong passes now: ${pct(at(n).kept - at(n).right)}. With many tries the correct-and-accepted chance approaches ${pct(S.rightOfKept(p, 1, wrong))}.`,
      });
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
    f.side.appendChild(h('div', c.el, legend, selected, ceiling));
    draw();
  },
});
