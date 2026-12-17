import { h, set, UI } from '@/ui';
import type { Visual } from '@/visuals/define';
import './pairs.css';

export const pairs: Visual = (host) => {
  const f = UI.fig(host, { do: 'What happens to the number of pairs when the sentence doubles?', tag: 'sketch' });
  let words = 4;
  let causal = false;
  let row = 0;
  const grid = h('div.pairs-grid', { role: 'img' });
  const total = h('strong');
  const working = h('div.note.depth-full');
  const rows = h('div.note.depth-closer');
  const draw = (): void => {
    let count = 0;
    grid.style.setProperty('--pairs', String(words));
    set(
      grid,
      Array.from({ length: words * words }, (_, i) => {
        const query = Math.floor(i / words);
        const allowed = !causal || query >= i % words;
        if (allowed) count++;
        return h('i', { class: allowed ? (query === row ? 'picked' : 'allowed') : 'blocked' });
      }),
    );
    grid.setAttribute('aria-label', `${words} query rows and ${words} key columns. Row ${row + 1} sees ${causal ? row + 1 : words} keys.`);
    total.textContent = `${count} pairs`;
    rows.textContent = `Query ${row + 1} sees ${causal ? row + 1 : words} keys.`;
    working.textContent = causal
      ? `${Array.from({ length: words }, (_, i) => i + 1).join(' + ')} = ${count}`
      : `${words} rows × ${words} keys = ${count}`;
    f.say({
      idea: causal
        ? `A word that is being written cannot look ahead. That leaves ${count} of the ${words * words} pairs.`
        : `Each row is one word looking, and each square is a word it checks. ${words} words make ${count} pairs.`,
      closer: 'One lit row shows the checks for one word.',
      full: causal ? 'Add up the growing row lengths.' : 'Two times the words, four times the pairs.',
    });
  };
  const slider = UI.slider({
    label: 'Query row',
    min: 1,
    max: 8,
    value: 1,
    on(value) {
      row = Math.min(words, value) - 1;
      slider.set(row + 1);
      draw();
    },
  });
  const resize = (n: number): void => {
    words = n;
    row = Math.min(row, words - 1);
    slider.el.querySelector('input')!.max = String(words);
    slider.set(row + 1);
    draw();
  };
  f.body.append(
    UI.seg(
      [
        [4, '4 words'],
        [8, '8 words'],
      ],
      4,
      resize,
      { label: 'Sentence length' },
    ),
    UI.seg(
      [
        ['full', 'Full attention'],
        ['causal', 'Look back only'],
      ],
      'full',
      (next) => {
        causal = next === 'causal';
        draw();
      },
      { label: 'Which pairs' },
    ),
    slider.el,
  );
  slider.el.classList.add('depth-closer');
  slider.el.querySelector('input')!.max = '4';
  f.side.append(h('div.note.depth-closer', 'Query rows ↓ · Key columns →'), grid, total, rows, working);
  draw();
};
