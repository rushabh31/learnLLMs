/** The check question at the end of each lesson, and the multi-question quiz. */
import { $, $$, h, s, set } from '../ui/dom';

/** Mark an option as the right one, with a tick that draws itself. */
function right(b: HTMLButtonElement): void {
  b.classList.add('ok');
  b.appendChild(
    s('svg', { class: 'tick', viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('path', { d: 'M3 8.5l3.5 3.5L13 4.5', pathLength: 1 })),
  );
}

/** Count an element's text up to its final number. */
function countUp(el: HTMLElement, to: number, text: (n: number) => string): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = text(to);
    return;
  }
  const t0 = performance.now();
  const tick = (now: number): void => {
    const x = Math.min(1, Math.max(0, (now - t0) / 600));
    el.textContent = text(Math.round(to * (1 - (1 - x) ** 3)));
    if (x < 1) requestAnimationFrame(tick);
  };
  el.textContent = text(0);
  requestAnimationFrame(tick);
}

/** Wire up a check question that the build already wrote into the page. */
export function wireCheck(host: HTMLElement, onRight: (lessonId: string) => void): void {
  const answer = Number(host.dataset.answer);
  const why = $('.cw', host);
  const buttons = $$<HTMLButtonElement>('.co button', host);
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => {
      if (!why) return;
      if (i === answer) {
        buttons.forEach((x) => (x.disabled = true));
        right(b);
        why.innerHTML = '<b>Yes.</b> ' + (why.dataset.why ?? '');
        host.closest('.view')?.querySelector('.pg-next')?.classList.add('nudge');
        onRight(host.dataset.check ?? '');
      } else {
        b.classList.add('no');
        b.disabled = true;
        why.textContent = 'Not quite. Have another go.';
      }
    });
  });
}

interface QuizData {
  /** lesson marked done at the end */
  completes: string;
  goodFrom: number;
  results: { perfect: string; good: string; start: string };
  /** all strings are HTML made at build time from the YAML */
  questions: { q: string; o: string[]; a: number; why: string }[];
}

/** Build a quiz: one question at a time, then a score. A question counts when answered right on the first try. */
export function buildQuiz(host: HTMLElement, onFinish: (lessonId: string) => void): void {
  let data: QuizData;
  try {
    data = JSON.parse(host.dataset.quiz ?? '') as QuizData;
  } catch {
    return;
  }
  const Q = data.questions;
  let k = 0;
  let score = 0;

  const start = (): void => {
    k = 0;
    score = 0;
    draw();
  };

  const draw = (): void => {
    // while questions are running the quiz's own button drives, and the pager's Continue steps aside
    host.classList.toggle('running', k < Q.length);
    if (k >= Q.length) {
      onFinish(data.completes);
      const line = score === Q.length ? data.results.perfect : score >= data.goodFrom ? data.results.good : data.results.start;
      const total = h('p.score');
      countUp(total, score, (n) => n + ' of ' + Q.length);
      set(
        host,
        h('p.ck', 'Your result'),
        total,
        h('p.cw', { html: line }),
        h('div.quiz-next', h('button.btn', { type: 'button', onclick: start }, 'Take it again')),
      );
      return;
    }
    const q = Q[k];
    const why = h('p.cw', { 'aria-live': 'polite' });
    let first = true;
    const next = h(
      'button.btn.go',
      {
        type: 'button',
        onclick: () => {
          k++;
          draw();
        },
      },
      k === Q.length - 1 ? 'See my result' : 'Next question',
    );
    const nextRow = h('div.quiz-next', { hidden: true }, next);
    const buttons: HTMLButtonElement[] = q.o.map((t, i) =>
      h('button', {
        type: 'button',
        html: t,
        onclick: () => {
          if (i === q.a) {
            buttons.forEach((b) => (b.disabled = true));
            right(buttons[i]);
            if (first) score++;
            why.innerHTML = '<b>Yes.</b> ' + q.why;
            nextRow.hidden = false;
            next.focus();
          } else {
            first = false;
            buttons[i].classList.add('no');
            buttons[i].disabled = true;
            why.textContent = 'Not quite. Have another go.';
          }
        },
      }),
    );
    set(host, h('p.ck', 'Question ' + (k + 1) + ' of ' + Q.length), h('p.cq', { html: q.q }), h('div.co', buttons), why, nextRow);
  };

  start();
}
