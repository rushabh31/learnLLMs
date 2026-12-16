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
  ODD,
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
    const line = h('i');

    const stack = h('div.copy-stack');
    const benchmark = library('asIs').length;
    const writeReading = (p: number[] | undefined): void => {
      const sents = library(which);
      const copies = sents.filter((line) => line.includes('roof')).length;
      const mat = p ? pct(p[LM.id.mat]) : null;
      const roof = p ? pct(p[LM.id.roof]) : null;
      const result = mat === null ? 'Train to measure the next-token chances.' : 'Mat ' + mat + ', roof ' + roof + '.';
      const duplicates = sents.filter((line) => line === ODD).length;
      const paper = h('span.copy-paper', { 'data-copies': Math.min(3, duplicates) }, '“the cat sat on the roof” × ' + duplicates);
      set(
        stack,
        paper,
        h('span', sents.length + ' sentences'),
        h('span.depth-closer', 'Start ' + benchmark),
        h('span.depth-full', 'Roof mentions ' + pct(copies / sents.length) + (p ? ' · predicted ' + roof : '')),
      );
      UI.trace(paper);
      f.say({
        idea: result,
        closer: copies + ' of ' + sents.length + ' mention roof.' + (p ? ' ' + result : ''),
        full: copies + '/' + sents.length + ' ≈ ' + pct(copies / sents.length) + ' mention roof.' + (p ? ' ' + result : ''),
      });
    };

    const draw = (): void => {
      const p = done.get(which);
      note.hidden = !!p;
      barBox.hidden = !p;
      if (p)
        bars.set([
          { t: 'mat', p: p[LM.id.mat] },
          { t: 'roof', p: p[LM.id.roof] },
        ]);
      line.style.width = p ? '100%' : '0%';
      go.disabled = !!p;
      go.textContent = p ? 'Trained' : 'Train on it';
      writeReading(p);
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
        stack,
        h('div.row', go),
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
    const row = UI.toks(B, {
      swap: [1, 2, 5],
      can: (i) => i in choices,
      on: (i) => {
        const c = choices[i];
        B[i] = c[(c.indexOf(B[i]) + 1) % c.length];
        draw();
      },
    });
    const cols = h('div.match-runs');
    const sum = h('div.sum.depth-full');
    const aRuns = runsOf(A);

    const draw = (): void => {
      const text = B.join(' ');
      const o = overlap(A, text);
      const bRuns = runsOf(text);
      row.querySelectorAll('.tok').forEach((tile, i) => {
        const word = tile.querySelector('.w');
        if (word && word.textContent !== B[i]) {
          word.textContent = B[i];
          tile.setAttribute('aria-label', 'Change the word ' + B[i]);
          UI.trace(tile);
        }
      });
      set(
        cols,
        aRuns.map((r, i) =>
          h(
            'div.match-run',
            h('span', r),
            h('b.depth-closer', { 'aria-label': r === bRuns[i] ? 'shared' : 'changed' }, r === bRuns[i] ? '—' : '×'),
            h('span', { cls: r === bRuns[i] ? '' : 'changed' }, bRuns[i]),
          ),
        ),
      );
      sum.innerHTML = `A and B share ${b(o.shared)} of ${b(o.all)} distinct runs`;
      f.say({
        idea: o.shared === o.all ? 'Every two-token run matches.' : 'Changing one token can break the runs on either side.',
        closer: o.shared + ' shared runs. ' + o.all + ' distinct runs across both sentences.',
        full: 'Overlap = ' + o.shared + ' ÷ ' + o.all + ' ≈ ' + pct(o.value) + '.',
      });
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
    const tally = h('div.keep-tally');
    const rows = LINES.map((line) => h('li', h('span.t', line), h('span.v', lossOf(line).toFixed(1)), h('span.why')));

    const draw = (last: Filter | null): void => {
      const out = sift(on);
      out.forEach((by, i) => {
        if (rows[i].classList.contains('out') !== !!by) UI.trace(rows[i]);
        rows[i].classList.toggle('out', !!by);
        rows[i].lastElementChild!.classList.add('depth-closer');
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
      set(
        tally,
        kept + ' of ' + LINES.length + ' lines kept',
        h(
          'small.depth-full',
          FILTERS.map(([key]) => [why[key], out.filter((value) => value === key).length] as const)
            .filter(([, n]) => n)
            .map(([label, n]) => label + ' ' + n)
            .join(' · ') || '0 removals',
        ),
      );
      f.say({
        idea: last && on.has(last) ? said[last] : kept + ' lines are kept.',
        closer: kept + ' kept, ' + (LINES.length - kept) + ' removed. Each stamped line shows its first matched rule.',
        full: LINES.length + ' − ' + (LINES.length - kept) + ' = ' + kept + ' kept. Overlapping rules remove each line once.',
      });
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

    UI.add(f.body, [h('div.filters', { role: 'group', 'aria-label': 'Filters' }, toggles), tally]);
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
    const pin = h('i.hash-true.depth-closer', { style: { left: pct(J) } });
    const mark = h('i.hash-estimate');
    barBox.append(h('div.hash-ruler', pin, mark));
    const reading = h('p.note.hash-legend');
    barBox.append(reading);
    const squares = h('div.sq-row', { role: 'img' });

    const draw = (): void => {
      const k = SIZES[at];
      const fa = fingerprint(PAIR[0], k, seed);
      const fb = fingerprint(PAIR[1], k, seed);
      const e = estimate(fa, fb);
      const n = Math.round(e * k);
      mark.style.left = 100 * e + '%';
      set(
        reading,
        'Estimate ' + pct(e),
        h('span.depth-closer', ' · exact ' + pct(J)),
        h('span.depth-full', ' · ' + n + '/' + k + ' matched'),
      );
      set(
        squares,
        fa.map((v, i) => h('i' + (v === fb[i] ? '.on' : ''))),
      );
      squares.setAttribute('aria-label', `${n} of ${k} places agree`);
      f.say({
        idea: 'Matches between fingerprints estimate overlap. Compare with the dashed exact mark.',
        closer: n + ' of ' + k + ' positions match. A new draw may land farther away.',
        full:
          n +
          ' ÷ ' +
          k +
          ' ≈ ' +
          pct(e) +
          '. Expected SE: √(J(1 − J) ÷ k) ≈ ' +
          (100 * Math.sqrt((J * (1 - J)) / k)).toFixed(1) +
          ' points.',
      });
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
