/**
 * Visuals for the lesson "exam" (Exams). All the numbers come from recipe.ts, which the unit test runs too.
 */
import type * as LM from '@/model/engine';
import { UI, h, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import {
  FIX,
  PAPERS,
  QUESTIONS,
  STARVED,
  crammer,
  fixRun,
  mark,
  placeExam,
  reader,
  score,
  se,
  starvedRun,
  type Marked,
  type Run,
  study,
} from './recipe';

/** An answer with a tick or a cross, so right and wrong are not told by colour alone. */
function answer(r: Marked): HTMLElement {
  return h(
    'span.ans' + (r.right ? '.yes' : '.no'),
    h('i', { role: 'img', 'aria-label': r.right ? 'right' : 'wrong' }, r.right ? '✓' : '✗'),
    r.says,
  );
}

export default defineVisuals({
  /* Two models, one that read and one that crammed, on the exam and on new questions. */
  'exam-leak': (host) => {
    const f = UI.fig(host, { do: 'Give both models the second paper', tag: 'real' });
    f.say('Two copies of our model are studying: one reads the sea stories, the other the exam paper…');
    UI.work(host, study, () => {
      const table = h('div.marks');
      const before = h('p.note.depth-closer');
      const seen = [score(mark(reader(), PAPERS[0])), score(mark(crammer(), PAPERS[0]))];

      const draw = (paper: number): void => {
        const qs = PAPERS[paper];
        const n = qs.length;
        const both = [mark(reader(), qs), mark(crammer(), qs)];
        const head = (name: string, rows: Marked[]): HTMLElement => h('div.hd', h('span', name), h('b', `${score(rows)} of ${n}`));
        set(
          table,
          h('div.hd', 'Question', h('span.depth-full', paper ? 'New paper' : 'Seen paper')),
          head('Read the sea stories', both[0]),
          head('Studied the exam paper', both[1]),
          qs.map((q, i) =>
            h('div.exam-row', { style: { '--reveal': i * 35 + 'ms' } }, h('div.q', q.ctx + ' ___'), answer(both[0][i]), answer(both[1][i])),
          ),
        );
        before.textContent = paper
          ? 'First paper: reader ' + seen[0] + '/' + n + ', crammer ' + seen[1] + '/' + n + '.'
          : 'Before study: ' + score(mark(model(), qs)) + ' of ' + n + '.';
        const [read, cram] = both.map(score);
        f.say({
          idea: paper ? 'The reader does better on the new questions.' : 'Both models tie on the paper they saw.',
          closer: 'Reader ' + read + '/' + n + ', crammer ' + cram + '/' + n + '. Difference ' + (read - cram) + ' correct.',
          full: paper
            ? 'New paper: ' + read + ' vs ' + cram + ' correct. Seen paper: ' + seen[0] + ' vs ' + seen[1] + '.'
            : 'Both training sets include the first paper. Each gets ' + read + ' of ' + n + ' right.',
        });
      };

      UI.add(f.body, [
        h(
          'div.stack',
          UI.seg<number>(
            [
              [0, 'The exam'],
              [1, 'New questions'],
            ],
            0,
            draw,
            { label: 'Paper' },
          ),
          before,
          h('p.note.admit', `The sea stories contain these sentences too. A real exam must keep its questions unread.`),
        ),
      ]);
      f.side.appendChild(table);
      draw(0);
    });
  },

  /* Train a model with few bird stories, mark it, sort the misses, fix it. */
  'exam-split': (host) => {
    const f = UI.fig(host, { do: 'Mark the exam, then sort the misses', tag: 'real' });
    const verbs = ['sat', 'slept', 'lay'];
    const table = h('div.grid');
    const total = placeExam.length;
    let m: LM.Model | null = null;
    let marks: Marked[] | null = null;
    let firstMarks: Marked[] | null = null;
    let stage: 'before' | 'marked' | 'sorted' | 'fixed' = 'before';
    let loop: Loop | null = null;

    const draw = (): void => {
      const rows = [...new Set(placeExam.map((q) => q.who))].map((who) => {
        const at = placeExam.flatMap((q, i) => (q.who === who ? [i] : []));
        return { who, at, misses: marks ? at.filter((i) => !marks![i].right).length : 0 };
      });
      const sorted = stage === 'sorted' || stage === 'fixed';
      if (stage === 'sorted') rows.sort((x, y) => y.misses - x.misses);
      table.classList.toggle('counted', sorted);
      set(
        table,
        h(
          'div.score',
          marks
            ? [h('b', `${score(marks)} of ${total}`), ' right', h('span.depth-closer', ' · ' + (total - score(marks)) + ' misses')]
            : `${total} questions, not marked yet`,
        ),
        h('span.col', 'Subject', h('span.depth-full', ' × action')),
        verbs.map((v) => h('span.col', v)),
        sorted ? h('span.col.group-score.depth-closer', h('span.depth-before-full', 'Missed'), h('span.depth-full', 'Now / Was')) : null,
        rows.map((r) => {
          const hot = stage === 'sorted' && r.misses > 0 ? '.on' : '';
          return [
            h('span.who' + hot, r.who),
            r.at.map((i) => {
              if (!marks) return h('span.ans', '—');
              const cell = answer(marks[i]);
              if (stage === 'fixed' && firstMarks && !firstMarks[i].right && marks[i].right) {
                cell.classList.add('repaired');
                cell.title = 'Correct after retraining';
              }
              return cell;
            }),
            sorted
              ? h(
                  'span.n.depth-closer' + hot,
                  h('span.depth-before-full', String(r.misses)),
                  h('span.depth-full', r.at.length - r.misses + '/' + (firstMarks ? r.at.filter((i) => firstMarks![i].right).length : 0)),
                )
              : null,
          ];
        }),
      );
    };

    const tell = (): void => {
      const right = marks ? score(marks) : 0;
      const old = firstMarks ? score(firstMarks) : 0;
      const bird = placeExam.flatMap((q, i) => (q.who === 'bird' ? [i] : []));
      const birdRight = bird.filter((i) => marks?.[i].right).length;
      f.say({
        idea:
          stage === 'before'
            ? 'Train and mark the paper.'
            : stage === 'fixed'
              ? 'The outlined cells were repaired.'
              : stage === 'sorted'
                ? 'The bird questions are the weak group.'
                : 'Sort the misses to find the weak group.',
        closer: marks
          ? right + ' of ' + total + ' overall. Bird: ' + birdRight + ' of ' + bird.length + '.'
          : 'The questions combine each subject with three actions.',
        full:
          stage === 'fixed'
            ? old +
              '/' +
              total +
              ' → ' +
              right +
              '/' +
              total +
              ', +' +
              ((100 * (right - old)) / total).toFixed(1) +
              ' points after ' +
              FIX.steps +
              ' nudges. This retest is diagnostic.'
            : 'The first library kept ' + STARVED.kept + ' bird stories.',
      });
    };

    const paint = (): void => {
      draw();
      tell();
      sort.disabled = stage === 'before';
      fix.disabled = stage === 'before' || stage === 'marked';
      const next = stage === 'before' ? train : stage === 'marked' ? sort : stage === 'sorted' ? fix : null;
      for (const x of [train, sort, fix]) {
        x.classList.toggle('go', x === next);
        x.classList.toggle('ghost', x !== next);
      }
    };

    const run = (job: Run, then: 'marked' | 'fixed'): void => {
      loop?.stop();
      const btns = [train, sort, fix];
      const was = btns.map((x) => x.textContent);
      const mine = then === 'marked' ? train : fix;
      btns.forEach((x) => (x.disabled = true));
      mine.textContent = 'Training…';
      const restore = (): void => {
        btns.forEach((x, i) => {
          x.textContent = was[i];
          x.disabled = false;
        });
      };
      const work = (n: number): boolean => {
        for (let i = 0; i < n && job.trainer.steps < job.steps; i++) job.trainer.step();
        if (job.trainer.steps < job.steps) {
          f.say(`Training: ${job.trainer.steps} of ${job.steps} nudges.`);
          return true;
        }
        if (then === 'marked') m = job.model;
        marks = mark(job.model, placeExam);
        if (then === 'marked') firstMarks = marks;
        stage = then;
        restore();
        paint();
        return false;
      };
      if (!UI.motion()) {
        work(job.steps);
        return;
      }
      loop = UI.loop(host, () => work(20));
      loop.stopped = () => {
        restore();
        paint();
      };
    };

    const train = UI.btn('Train and mark', () => run(starvedRun(), 'marked'), 'sm');
    const sort = UI.btn(
      'Sort by who',
      () => {
        stage = 'sorted';
        marks = mark(m!, placeExam);
        paint();
      },
      'sm',
    );
    const fix = UI.btn('Add bird stories and train', () => run(fixRun(m!), 'fixed'), 'sm');

    UI.add(f.body, [h('div.row', train, sort, fix)]);
    f.side.appendChild(table);
    paint();
  },

  /* The error bar on a score, for any number of questions. */
  'exam-noise': (host) => {
    const f = UI.fig(host, { do: 'Slide the number of questions', tag: 'Real maths' });
    let n: number = 21;
    let pc = 85;
    const W = 320;
    const x = (p: number): number => 16 + p * (W - 32);
    const band = s('rect', { y: 20, height: 26, rx: 8, fill: 'var(--fill)', opacity: 0.45 });
    const ends = [
      s('line', { y1: 18, y2: 47, class: 'end-tick depth-closer' }),
      s('line', { y1: 18, y2: 47, class: 'end-tick depth-closer' }),
    ];
    const interval = h('p.note.exam-interval.depth-full');
    const at = s('line', { y1: 12, y2: 54, stroke: 'var(--deep)', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
    const svg = s(
      'svg',
      {
        viewBox: `0 0 ${W} 84`,
        width: '100%',
        role: 'img',
        'aria-label': 'A scale from 0 to 100% with the score marked and a band of two standard errors on each side',
      },
      s('rect', { x: 16, y: 20, width: W - 32, height: 26, rx: 8, fill: 'var(--card)', stroke: 'var(--line)' }),
      band,
      ends,
      at,
      [0, 0.5, 1].map((p) =>
        s('text', { class: 'svgm', x: x(p), y: 74, 'text-anchor': p === 0 ? 'start' : p === 1 ? 'end' : 'middle' }, p * 100 + '%'),
      ),
    );
    const st = h('div.stat.exam-se');
    const pts = (v: number): string => (v * 100 < 9.95 ? (v * 100).toFixed(1) : (v * 100).toFixed(0));

    const draw = (): void => {
      const p = pc / 100;
      const e = se(p, n);
      const lo = Math.max(0, p - 2 * e);
      const hi = Math.min(1, p + 2 * e);
      [lo, hi].forEach((v, i) => {
        ends[i].setAttribute('x1', String(x(v)));
        ends[i].setAttribute('x2', String(x(v)));
      });
      band.setAttribute('x', x(lo).toFixed(1));
      band.setAttribute('width', (x(hi) - x(lo)).toFixed(1));
      at.setAttribute('x1', x(p).toFixed(1));
      at.setAttribute('x2', x(p).toFixed(1));
      set(
        st,
        h('div', h('b', '± ' + pts(e)), h('span', 'one SE, in points')),
        h('div', h('b', '± ' + pts(2 * e)), h('span', 'the band: two SE')),
      );
      interval.textContent = (100 * lo).toFixed(1) + '% to ' + (100 * hi).toFixed(1) + '% (approx.)';
      UI.trace(at);
      f.say({
        idea: 'At ' + pc + '%, the band spans ' + (100 * lo).toFixed(1) + '–' + (100 * hi).toFixed(1) + '%.',
        closer: UI.num(n) + ' questions: ±' + pts(2 * e) + ' points for two standard errors, clipped to 0–100%.',
        full:
          'SE = √(' +
          p.toFixed(2) +
          ' × ' +
          (1 - p).toFixed(2) +
          ' ÷ ' +
          UI.num(n) +
          ') ≈ ' +
          (100 * e).toFixed(2) +
          ' points. One score only.',
      });
    };

    const qn = UI.slider({
      label: 'Questions',
      min: 0,
      max: QUESTIONS.length - 1,
      value: QUESTIONS.indexOf(21),
      fmt: (i) => UI.num(QUESTIONS[i]),
      on: (i) => {
        n = QUESTIONS[i];
        draw();
      },
    });
    const sc = UI.slider({
      label: 'Score',
      min: 50,
      max: 95,
      step: 5,
      value: pc,
      fmt: (v) => v + '%',
      on: (v) => {
        pc = v;
        draw();
      },
    });
    UI.add(f.body, [h('div.stack', qn.el, sc.el)]);
    UI.add(f.side, [svg, interval, st]);
    draw();
  },
});
