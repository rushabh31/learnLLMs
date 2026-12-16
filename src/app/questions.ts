/** The check question at the end of each lesson, and the multi-question quiz. */
import { $, $$, h, set } from '../ui/dom';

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
        b.classList.add('ok');
        why.innerHTML = '<b>Yes.</b> ' + (why.dataset.why ?? '');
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
    if (k >= Q.length) {
      onFinish(data.completes);
      const line = score === Q.length ? data.results.perfect : score >= data.goodFrom ? data.results.good : data.results.start;
      set(
        host,
        h('p.ck', 'Your result'),
        h('p.score', score + ' of ' + Q.length),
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
            buttons[i].classList.add('ok');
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
