/** The lesson check and the first-try quiz. */
import { $, $$, h, s, set } from '../ui/dom';
import './questions.css';

function right(b: HTMLButtonElement): void {
  b.classList.add('ok');
  b.append(
    s('svg', { class: 'tick', viewBox: '0 0 16 16', 'aria-hidden': 'true' }, s('path', { d: 'M3 8.5l3.5 3.5L13 4.5', pathLength: 1 })),
  );
}

function bindOptions(
  buttons: HTMLButtonElement[],
  answer: number,
  feedback: HTMLElement,
  why: string,
  hints: string[],
  onRight: (first: boolean) => void,
): void {
  let first = true;
  buttons.forEach((button, i) => {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      if (i === answer) {
        right(button);
        button.setAttribute('aria-label', button.textContent + ' (correct)');
        buttons.forEach((option) => option.setAttribute('aria-disabled', 'true'));
        feedback.innerHTML = '<b>Yes.</b> ' + why;
        onRight(first);
        return;
      }
      first = false;
      button.classList.add('no');
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('aria-label', button.textContent + ' (incorrect, tried)');
      button.append(h('span.option-cross', { 'aria-hidden': 'true' }, '×'));
      feedback.innerHTML = '<b>Try again.</b> ' + (hints[i] || 'Choose another answer.');
    });
  });
}

/** Wire up a check question from the built page. */
export function wireCheck(host: HTMLElement, onRight: (lessonId: string) => void): void {
  const feedback = $('.cw', host);
  if (!feedback) return;
  bindOptions(
    $$<HTMLButtonElement>('.co button', host),
    Number(host.dataset.answer),
    feedback,
    feedback.dataset.why ?? '',
    JSON.parse(host.dataset.hints ?? '[]') as string[],
    () => {
      host.closest('.view')?.querySelector('.pg-next')?.classList.add('nudge');
      onRight(host.dataset.check ?? '');
    },
  );
}

interface QuizData {
  completes: string;
  goodFrom: number;
  results: { perfect: string; good: string; start: string };
  questions: { q: string; o: string[]; a: number; why: string; hints?: string[] }[];
  topics?: ({ title: string; href: string } | null)[];
}

/** Build the quiz and track which questions took a retry. */
export function buildQuiz(host: HTMLElement, onFinish: (lessonId: string) => void): void {
  let data: QuizData;
  try {
    data = JSON.parse(host.dataset.quiz ?? '') as QuizData;
  } catch {
    return;
  }

  const questions = data.questions;
  const attempts: boolean[] = [];

  const draw = (focus: boolean): void => {
    const k = attempts.length;
    const running = k < questions.length;
    host.classList.toggle('running', running);
    const marks = h(
      'ol.quiz-progress',
      { 'aria-label': 'Question progress' },
      questions.map((_, i) => {
        const state = i < k ? (attempts[i] ? 'First try' : 'Retried') : i === k ? 'Current' : 'Upcoming';
        const mark = state === 'First try' ? '✓' : state === 'Retried' ? '↺' : String(i + 1);
        return h(
          'li',
          { 'data-state': state, 'aria-current': state === 'Current' ? 'step' : null, 'aria-label': 'Question ' + (i + 1) + ', ' + state },
          h('span', { 'aria-hidden': 'true' }, mark),
        );
      }),
    );
    const header = h(
      'div.ck.quiz-header',
      h('p', { tabindex: -1 }, running ? 'Question ' + (k + 1) + ' of ' + questions.length : 'Your result'),
      marks,
    );
    if (!running) {
      onFinish(data.completes);
      const score = attempts.filter(Boolean).length;
      const line = score === questions.length ? data.results.perfect : score >= data.goodFrom ? data.results.good : data.results.start;
      const topics = attempts.flatMap((first, i) => {
        const topic = data.topics?.[i];
        return first || !topic ? [] : [h('a', { href: topic.href }, topic.title)];
      });
      set(
        host,
        header,
        h('p.score', score + ' of ' + questions.length),
        h('p.cw', { html: line }),
        topics.length ? h('div.quiz-topics', h('b', 'Revisit'), ...topics) : null,
        h(
          'div.quiz-next',
          h(
            'button.btn',
            {
              type: 'button',
              onclick: () => {
                attempts.length = 0;
                draw(true);
              },
            },
            'Take it again',
          ),
        ),
      );
    } else {
      const q = questions[k];
      const feedback = h('p.cw', { 'aria-live': 'polite' });
      const next = h(
        'button.btn.go',
        {
          type: 'button',
          'aria-disabled': 'true',
          onclick: () => {
            if (attempts.length > k) draw(true);
          },
        },
        k === questions.length - 1 ? 'See my result' : 'Next question',
      );
      const buttons = q.o.map((html) => h('button', { type: 'button', html }));
      bindOptions(buttons, q.a, feedback, q.why, q.hints ?? [], (first) => {
        attempts.push(first);
        const item = marks.children[k] as HTMLElement;
        item.removeAttribute('aria-current');
        item.dataset.state = first ? 'First try' : 'Retried';
        item.setAttribute('aria-label', 'Question ' + (k + 1) + ', ' + item.dataset.state);
        item.children[0].textContent = first ? '✓' : '↺';
        next.removeAttribute('aria-disabled');
        next.focus();
      });
      set(host, header, h('p.cq', { html: q.q }), h('div.co', buttons), feedback, h('div.quiz-next', next));
    }
    if (focus) $('p', header)?.focus();
  };

  draw(false);
}
