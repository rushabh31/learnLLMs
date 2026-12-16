/**
 * Visuals for the lesson "clean" (Clean data). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { words } from '@/visuals/shared';
import './figures.css';
import {
  CAT,
  COPIES,
  FILTERS,
  LINES,
  NOT_LANGUAGE,
  PAIR,
  SIZES,
  TRAIN,
  estimate,
  fingerprint,
  library,
  lossOf,
  overlap,
  run,
  runsOf,
  sift,
  type Filter,
  type LibName,
} from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';

export default defineVisuals({
  /* Train the same model on four libraries: as written, with one sentence copied 60 times, cleaned, and over-cleaned. */
  'clean-copies': (host) => {
    const f = UI.fig(host, { do: 'Pick a library and train a model on it', tag: 'real' });
    const done = new Map<LibName, number[]>();
    let which: LibName = 'copied';
    let loop: Loop | null = null;
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const note = h('div.note', 'Not trained yet');
    const size = h('span.size');
    const line = h('i');

    const sayOf = (p: number[] | undefined): string => {
      const sents = library(which);
      if (!p)
        return which === 'copied'
          ? `${b(sents.length)} sentences. ${b(COPIES)} of them are one sentence, copied. Guess what the model will say, then train it.`
          : which === 'asIs'
            ? `The library as it was written, ${b(sents.length)} sentences. Train a model on it.`
            : which === 'copiesOut'
              ? `The ${COPIES} copies are taken out again, and nothing else is touched. Train on what is left.`
              : `Now every sentence is kept once, so only ${b(sents.length)} are left. What will mat get? Guess, then train.`;
      const of = (w: string): string => b(pct(p[LM.id[w]]));
      const top = LM.top(p, 5);
      switch (which) {
        case 'copied':
          return `Roof, at ${of('roof')}. Mat, the honest favourite, has ${of('mat')}. One copied page outvoted every cat story in the library.`;
        case 'asIs':
          return `The library as written. Mat ${of('mat')}, sofa ${of('sofa')}. The course’s own recipe, run again from scratch.`;
        case 'copiesOut':
          return `The ${COPIES} copies are out and nothing else was touched. Mat is back at ${of('mat')}.`;
        default:
          return `The cat’s five places, ${top.map((t) => t.w).join(', ')}, all get close to ${b(pct(top[0].p))}. The repeats were how the model knew that cats prefer mats.`;
      }
    };

    const draw = (): void => {
      const p = done.get(which);
      note.hidden = !!p;
      barBox.hidden = !p;
      if (p) bars.set(UI.topItems(p, 5, LM.top(p, 1)[0].w));
      size.textContent = library(which).length + ' sentences';
      line.style.width = p ? '100%' : '0%';
      go.disabled = !!p;
      go.textContent = p ? 'Trained' : 'Train on it';
      f.say(sayOf(p));
    };

    const stop = (): void => {
      loop?.stop();
      loop = null;
      draw();
    };

    const go = UI.btn(
      'Train on it',
      () => {
        const r = run(library(which));
        const key = which;
        go.disabled = true;
        go.textContent = 'Training…';
        const work = (n: number): boolean => {
          const over = r.step(n);
          line.style.width = ((r.steps / TRAIN.steps) * 100).toFixed(0) + '%';
          if (!over) return true;
          done.set(key, r.model.next(CAT));
          draw();
          return false;
        };
        if (!UI.motion()) {
          work(TRAIN.steps);
          return;
        }
        loop = UI.loop(host, () => work(12));
        loop.stopped = stop;
      },
      'go',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        UI.seg<LibName>(
          [
            ['asIs', 'As it is'],
            ['copied', `With ${COPIES} copies`],
            ['copiesOut', 'Copies removed'],
            ['noRepeats', 'Every repeat removed'],
          ],
          which,
          (v) => {
            which = v;
            stop();
          },
          { wrap: true, label: 'Library' },
        ),
        h('div.row', go, size),
        h('div.prog', { 'aria-hidden': 'true' }, line),
      ),
    ]);
    UI.add(f.side, [UI.toks(words('cat', 'sat'), { blank: '?' }), note, barBox]);
    draw();
  },

  /* Two sentences, their two-word runs, and the share of runs they have in common. */
  'clean-near': (host) => {
    const f = UI.fig(host, { do: 'Change a word and watch the overlap', tag: 'Real maths' });
    const choices: Record<number, readonly string[]> = { 1: ['cat', 'kitten', 'dog'], 2: ['sat', 'slept'], 5: ['mat', 'rug', 'sofa'] };
    const A = PAIR[0];
    const B = A.split(' ');
    const row = h('div');
    const cols = h('div.runs');
    const sum = h('div.sum');

    const draw = (): void => {
      const text = B.join(' ');
      const o = overlap(A, text);
      set(
        row,
        UI.toks(B, {
          swap: [1, 2, 5],
          can: (i) => i in choices,
          on: (i) => {
            const c = choices[i];
            B[i] = c[(c.indexOf(B[i]) + 1) % c.length];
            draw();
          },
        }),
      );
      const col = (name: string, mine: string, other: string): HTMLElement => {
        const theirs = runsOf(other);
        return h(
          'div',
          h('b', name),
          runsOf(mine).map((r) => {
            const same = theirs.includes(r);
            return h('span' + (same ? '.same' : ''), r, h('i', { 'aria-label': same ? 'shared' : 'not shared' }, same ? '✓' : ''));
          }),
        );
      };
      set(cols, col('A', A, text), col('B', text, A));
      sum.innerHTML = `${b(o.shared)} shared of ${b(o.all)} runs. Overlap ${b(pct(o.value))}`;
      const changed = A.split(' ').filter((w, i) => w !== B[i]).length;
      f.say(
        changed === 0
          ? `Every run is shared. Overlap ${b('100%')}: an exact copy.`
          : changed === 1
            ? `One word changed, and ${b(2)} of the 6 runs changed with it. On a whole page one word hardly moves the overlap, so a cleaner can say: above ${b('70%')}, it is the same page.`
            : changed === 2
              ? `Two words changed. Overlap ${b(pct(o.value))}. Still the same shape, but much less of the same text.`
              : `Overlap ${b(pct(o.value))}. These are different sentences that share only their glue.`,
      );
    };

    UI.add(f.body, [h('div.stack', h('div.a', h('b', 'A'), ' ' + A), row)]);
    UI.add(f.side, [cols, sum]);
    draw();
  },

  /* Eight scraped lines and four filters. The "not language" filter is the shipped model's own loss. */
  'clean-rules': (host) => {
    const f = UI.fig(host, { do: 'Switch the filters on, one at a time', tag: 'real', cols: '2fr 3fr' });
    const on = new Set<Filter>();
    const why: Record<Filter, string> = { short: 'short', language: 'junk', copy: 'copy', exam: 'exam' };
    const rows = LINES.map((line) => h('li', h('span.t', line), h('span.v', lossOf(line).toFixed(1)), h('span.why')));

    const draw = (last: Filter | null): void => {
      const out = sift(on);
      out.forEach((by, i) => {
        rows[i].classList.toggle('out', !!by);
        rows[i].lastElementChild!.textContent = by ? why[by] : '';
      });
      const kept = out.filter((x) => !x).length;
      const salad = LINES.find((l) => l.startsWith('sofa'))!;
      const said: Record<Filter, string> = {
        short: `“the cat .” has two words. A rule about length needs no model and no thought.`,
        language: `The model itself is the filter here. “the cat sat on the mat .” costs it a loss of ${b(lossOf(LINES[0]).toFixed(1))}. The scrambled line costs ${b(lossOf(salad).toFixed(1))}. Anything above ${b(NOT_LANGUAGE)} goes.`,
        copy: `The mat sentence is in twice. The first one stays and the second one goes.`,
        exam: `The parrot line is a question this model will be tested on later. Left in, the model could pass by remembering the answer.`,
      };
      f.say(
        on.size === FILTERS.length
          ? `${b(kept)} of ${LINES.length} lines are left. Four cheap rules, and no person read anything.`
          : last && on.has(last)
            ? `${said[last]} Kept: ${b(kept)} of ${LINES.length}.`
            : on.size
              ? `Kept: ${b(kept)} of ${LINES.length}.`
              : `Eight scraped lines. The number beside each is our model’s loss on it: how badly it would have guessed those words.`,
      );
    };

    const toggles = FILTERS.map(([id, label]) => {
      const el: HTMLButtonElement = h(
        'button.chip',
        {
          type: 'button',
          'aria-pressed': 'false',
          onclick: () => {
            if (!on.delete(id)) on.add(id);
            el.classList.toggle('on', on.has(id));
            el.setAttribute('aria-pressed', String(on.has(id)));
            draw(id);
          },
        },
        label,
      );
      return el;
    });

    UI.add(f.body, [h('div.filters', { role: 'group', 'aria-label': 'Filters' }, toggles)]);
    UI.add(f.side, [h('ul.lines', rows)]);
    draw(null);
  },

  /* MinHash on the cat and kitten sentences: more hash functions, a steadier estimate. */
  'clean-hash': (host) => {
    const f = UI.fig(host, { do: 'Add fingerprints and watch the estimate settle', tag: 'Real maths' });
    let at = SIZES.indexOf(16);
    let seed = 1;
    const J = overlap(PAIR[0], PAIR[1]).value;
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '5.2em' });
    const squares = h('div.sq-row', { role: 'img' });

    const draw = (): void => {
      const k = SIZES[at];
      const fa = fingerprint(PAIR[0], k, seed);
      const fb = fingerprint(PAIR[1], k, seed);
      const e = estimate(fa, fb);
      const n = Math.round(e * k);
      bars.set([
        { t: 'true', p: J },
        { t: 'estimate', p: e, cls: 'hot' },
      ]);
      set(
        squares,
        fa.map((v, i) => h('i' + (v === fb[i] ? '.on' : ''))),
      );
      squares.setAttribute('aria-label', `${n} of ${k} places agree`);
      f.say(
        `True overlap ${b(pct(J))}. With ${b(k)} numbers each, the two fingerprints agree in ${b(n)} of ${b(k)} places: an estimate of ${b(pct(e))}.`,
      );
    };

    const sl = UI.slider({
      label: 'Numbers in a fingerprint',
      min: 0,
      max: SIZES.length - 1,
      value: at,
      fmt: (i) => SIZES[i],
      on: (i) => {
        at = Math.round(i);
        draw();
      },
    });
    UI.add(f.body, [
      h(
        'div.stack',
        h('div.pair', PAIR[0], h('br'), PAIR[1]),
        sl.el,
        h(
          'div.row',
          UI.btn(
            'Other hash functions',
            () => {
              seed++;
              draw();
            },
            'ghost',
          ),
        ),
      ),
    ]);
    UI.add(f.side, [h('div.stack', barBox, squares)]);
    draw();
  },
});
