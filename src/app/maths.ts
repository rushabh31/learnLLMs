/** The lesson's worked examples are fetched only when a learner opens the dialog. */
import { h } from '../ui/dom';
import { depth } from './depth';
import './maths.css';

type Calculation = [plain: string, arithmetic: string, substitution: string, value: number | null];

interface Topic {
  title: string;
  ask: string;
  key: string;
  rule: string;
  unit: string;
  cases: [{ label: string; steps: Calculation[] }, { label: string; steps: Calculation[] }];
}

const examples = import.meta.glob<Topic[]>('/content/lessons/*/maths.json', { import: 'default' });
const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 6 });

/** Show the selected formula's example, or a topic picker when opened from the introduction. */
export async function openMaths(lesson: string, opener: HTMLButtonElement): Promise<void> {
  const intro = opener.dataset.maths === 'intro';
  const heading = h('h2', { id: 'maths-heading' }, 'Worked example');
  const live = h('p.maths-message', { role: 'status' }, 'Loading…');
  const dialog = h('dialog.maths', { id: 'maths', 'aria-labelledby': heading.id });
  const close = h(
    'button.maths-close',
    {
      type: 'button',
      'data-maths-action': 'close',
      'aria-label': 'Close maths',
      autofocus: true,
      onclick: () => dialog.close(),
    },
    '×',
  );
  const content = h('div.maths-content', live);

  dialog.append(h('header', h('div', h('span.maths-kicker', 'learnLLMs · Maths'), heading), close), content);
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    opener.focus({ preventScroll: true });
  });
  document.body.append(dialog);
  dialog.showModal();

  const load = examples[`/content/lessons/${lesson}/maths.json`];
  try {
    const topics = await load?.();
    if (!dialog.open) return;
    const index = intro ? 0 : Number(opener.dataset.maths);
    if (!topics?.[index]) {
      live.textContent = 'There is no worked example for this formula yet.';
      return;
    }
    mount(dialog, content, heading, topics, index, intro);
  } catch {
    live.textContent = 'The worked example could not load. Close this window and try again.';
  }
}

/** Build controls once so changing the example never removes focus from the control used. */
function mount(
  dialog: HTMLDialogElement,
  host: HTMLElement,
  heading: HTMLElement,
  topics: Topic[],
  topicIndex: number,
  intro: boolean,
): void {
  let topic = topics[topicIndex];
  let level = depth();
  let step = 0;
  let active = 0;
  const select = h(
    'select',
    { id: 'maths-topic' },
    topics.map(({ title }, i) => h('option', { value: i }, title)),
  );
  select.value = String(topicIndex);
  const ask = h('p.maths-question');
  const progress = h('span.maths-progress');
  const plain = h('p.maths-plain');
  const arithmetic = h('p.maths-arithmetic');
  const rule = h('p.maths-rule');
  const key = h('p.maths-key');
  const substitution = h('p.maths-substitution');
  const full = h('div.maths-full', rule, key, substitution);
  const unit = h('span');
  const walkthrough = h('div.maths-walkthrough', { 'aria-hidden': 'true' });
  const chart = h(
    'section.maths-compare',
    { 'aria-label': 'Compare the two cases' },
    h('div.maths-caption', h('strong', 'Compare cases'), unit),
  );
  const graph = [0, 1].map(() => {
    const label = h('span');
    const value = h('strong');
    const detail = h('p.maths-comparison-detail');
    const fill = h('i');
    const track = h('div.maths-track', { 'aria-hidden': 'true' }, fill);
    const counters = h('div.maths-counters', { 'aria-hidden': 'true', hidden: true });
    chart.append(h('div.maths-row', h('div.maths-caption', label, value), detail, track, counters));
    return { label, value, detail, fill, track, counters };
  });
  const scale = h('div.maths-scale', { 'aria-hidden': 'true' }, h('span'), h('span', '0'), h('span'));
  chart.append(scale, walkthrough);
  const levels = ['Idea', 'Closer', 'In full'].map((label, i) =>
    h(
      'button',
      {
        type: 'button',
        'data-maths-depth': i + 1,
        onclick: () => {
          level = i + 1;
          paint();
        },
      },
      label,
    ),
  );
  const cases = graph.map((_, i) =>
    h('button', {
      type: 'button',
      'data-maths-case': i,
      onclick: () => {
        active = i;
        paint();
      },
    }),
  );
  const action = (name: string, label: string, onclick: () => void): HTMLButtonElement =>
    h('button', { type: 'button', 'data-maths-action': name, onclick }, label);
  const previous = action('previous', '← Previous', () => {
    if (step === 0) return;
    step--;
    paint();
    revealExplanation();
  });
  const next = action('next', 'Next →', () => {
    if (step === topic.cases[active].steps.length - 1) return;
    step++;
    paint();
    revealExplanation();
  });
  const replay = action('replay', '↺ Replay', () => {
    step = 0;
    paint(true);
    revealExplanation();
  });
  const explanation = h('div.maths-explain', { 'aria-live': 'polite', 'aria-atomic': 'true' }, progress, plain, arithmetic, full);

  function revealExplanation(): void {
    const viewport = host.getBoundingClientRect();
    const counter = progress.getBoundingClientRect();
    const paragraph = plain.getBoundingClientRect();
    if (counter.top < viewport.top || paragraph.bottom > viewport.bottom) {
      host.scrollTop += explanation.getBoundingClientRect().top - viewport.top;
    }
  }

  function paint(animate = false): void {
    const [words, maths, symbols] = topic.cases[active].steps[step];
    const count = topic.cases[active].steps.length;
    if (!intro) heading.textContent = topic.title;
    ask.textContent = topic.ask;
    plain.textContent = words;
    arithmetic.textContent = maths;
    arithmetic.hidden = level < 2;
    full.hidden = level < 3;
    rule.textContent = topic.rule;
    key.textContent = topic.key;
    substitution.textContent = symbols;
    progress.textContent = `Step ${step + 1} of ${count}`;
    previous.setAttribute('aria-disabled', String(step === 0));
    next.setAttribute('aria-disabled', String(step === count - 1));
    unit.textContent = topic.unit;
    levels.forEach((b, i) => b.setAttribute('aria-pressed', String(level === i + 1)));
    const values = topic.cases.flatMap((c) => c.steps.map((s) => s[3] ?? 0));
    const max = Math.max(...values.map(Math.abs)) || 1;
    const signed = values.some((v) => v < 0);
    chart.classList.toggle('signed', signed);
    const countable =
      /^(?:tokens|words|cards|patches|pairs|matches|entries|looks per head)$/.test(topic.unit) &&
      !signed &&
      max <= 12 &&
      values.every(Number.isInteger);
    const between = topic.cases.every((c) => c.steps[step][3] === null);
    unit.hidden = between;
    walkthrough.hidden = !between;
    walkthrough.replaceChildren(
      ...topic.cases[active].steps.map(([operation], i) =>
        h('span', { class: i === step ? 'current' : undefined, title: operation }, i + 1),
      ),
    );
    scale.hidden = between;
    scale.firstElementChild!.textContent = signed ? number.format(-max) : '';
    scale.lastElementChild!.textContent = number.format(max);
    cases.forEach((b, i) => {
      const c = topic.cases[i];
      const [description, calculation, , value] = c.steps[step];
      const row = graph[i];
      b.textContent = c.label;
      b.setAttribute('aria-pressed', String(active === i));
      row.label.textContent = c.label;
      row.value.hidden = value === null;
      row.value.textContent = value === null ? '' : number.format(value);
      row.detail.hidden = value !== null;
      row.detail.textContent = level === 1 ? description : calculation;
      row.track.hidden = countable || value === null;
      row.counters.hidden = !countable || value === null;
      if (!row.counters.hidden) {
        while (row.counters.childElementCount > max) row.counters.lastElementChild!.remove();
        while (row.counters.childElementCount < max) row.counters.append(h('i'));
        [...row.counters.children].forEach((cell, j) => cell.classList.toggle('filled', j < (value ?? 0)));
      }
      row.fill.style.setProperty('--value', String((value ?? 0) / max));
      if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        row.fill.getAnimations().forEach((animation) => animation.cancel());
        row.fill.animate([{ transform: 'scaleX(0)' }, {}], { duration: 400, easing: 'ease-out' });
      }
    });
  }

  select.addEventListener('change', () => {
    topic = topics[Number(select.value)];
    step = active = 0;
    paint(true);
  });
  host.replaceChildren(
    ...(intro ? [h('label.maths-picker', 'Topic', select)] : []),
    ask,
    h('div.maths-options', { role: 'group', 'aria-label': 'Maths depth' }, levels),
    h('div.maths-options', { role: 'group', 'aria-label': 'Choose a case' }, cases),
    h('div.maths-canvas', explanation, chart),
  );
  dialog.append(h('footer.maths-actions', previous, replay, next));
  paint(true);
}
