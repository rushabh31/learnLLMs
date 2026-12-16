/** The paper’s concepts demonstrated using the shipped tiny model. */
import * as LM from '@/model/engine';
import { UI, h, s, set, pct, type Loop } from '@/ui';
import type { Visual } from '@/visuals/define';
import { label, model, subjHead } from '@/visuals/shared';
import './real.css';

const CAT = 'the cat sat on the';
const b = (x: string | number): string => '<b>' + x + '</b>';
const num2 = (x: number, digits = 2): string => x.toFixed(digits).replace('-', '−');
const names = (words: string[]): string[] => words.map((w, i) => (w === 'the' ? (i === 1 ? 'the₁' : 'the₂') : w));

export const direct: Visual = (host) => {
  const f = UI.fig(host, { do: 'Choose a word to see where it looks', tag: 'real' });
  const fw = model().forward(LM.context(CAT));
  const ws = names(fw.ids.map(label));
  const sh = subjHead();
  let head = sh;
  let row = fw.T - 1;
  let all = false;
  const x = (i: number): number => (i === 0 ? 70 : 90 + 100 * i);
  const paths = ws.flatMap((_, r) =>
    ws.slice(0, r + 1).map((_, i) => ({
      r,
      i,
      value: -1,
      el: s('path', {
        opacity: 0,
        d:
          i === r
            ? `M${x(r)} 82 C${x(r) - 35} 37 ${x(r) + 35} 37 ${x(r)} 82`
            : `M${x(r)} 82 Q${(x(r) + x(i)) / 2} ${82 - 28 * (r - i)} ${x(i)} 82`,
      }),
    })),
  );
  const svg = s(
    'svg',
    { class: 'looks', viewBox: '0 0 640 88', preserveAspectRatio: 'none', role: 'img' },
    paths.map(({ el }) => el),
  );
  const tiles = h('div');
  const local = h('div', svg, tiles);
  const grid = h('table.look-grid', { 'aria-label': 'Attention shares by looking word and word seen' });
  const score = h('div.note.depth-full');
  const calculation = h('div', score);
  let glide: Loop | null = null;
  const select = (i: number): void => {
    const wasAll = all;
    row = i;
    all = false;
    draw();
    if (wasAll) tiles.querySelectorAll('button')[i]?.focus({ preventScroll: true });
  };
  const gridRows = ws.map((word, i) => {
    const cells = ws.map((_, j) => h('td', j > i ? { 'aria-label': 'Future word blocked' } : null));
    const el = h(
      'tr',
      h(
        'th',
        { scope: 'row' },
        UI.btn(word, () => select(i), 'ghost'),
      ),
      cells,
    );
    return { el, cells };
  });
  UI.add(grid, [
    h(
      'thead',
      h(
        'tr',
        h('td', 'From'),
        ws.map((w) => h('th', { scope: 'col' }, w)),
      ),
    ),
    h(
      'tbody',
      gridRows.map(({ el }) => el),
    ),
  ]);

  const draw = (): void => {
    local.hidden = all;
    grid.hidden = !all;
    calculation.hidden = all;
    const focus = [...tiles.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
    const weights = fw.att[head][row];
    const max = Math.max(...weights);
    const most = weights.indexOf(max);
    if (all) {
      gridRows.forEach(({ el, cells }, r) => {
        el.classList.toggle('active', r === row);
        cells.forEach((cell, i) => {
          const p = fw.att[head][r][i];
          cell.textContent = i > r ? '—' : pct(p);
          cell.style.setProperty('--a', String(p));
        });
      });
    } else {
      set(
        tiles,
        UI.toks(ws, {
          sel: row,
          dimFrom: row + 1,
          sub: ws.map((_, i) => (i > row ? '—' : pct(weights[i]))),
          attn: ws.map((_, i) => (i === most ? 1 : null)),
          on: select,
        }),
      );
      tiles.querySelectorAll('.s').forEach((caption, i) => {
        if (i !== row && i !== most && i <= row) caption.classList.add('depth-closer');
      });
      if (focus >= 0) tiles.querySelectorAll('button')[focus]?.focus({ preventScroll: true });
    }
    svg.setAttribute('aria-label', `${ws[row]} gives ${ws[most]} its largest share, ${pct(max)}. Future words are blocked.`);
    every.textContent = all ? 'One word at a time' : 'Every look at once';
    every.setAttribute('aria-pressed', String(all));
    const future = fw.T - row - 1;
    const idea = all
      ? 'Each row is one word’s look. Dashes mark future words that the head cannot see.'
      : `${b(ws[row])} looks most at ${b(most === row ? 'itself' : ws[most])} (${b(pct(max))}). The loop marks its share of itself.`;
    const closer = all
      ? 'The diagonal is each word’s share of itself. Select a row to reopen its arcs.'
      : `${b(ws[row])} can see ${b(row + 1)} positions including itself. ${b(future)} future positions are blocked.`;
    const scores = fw.sc[head][row];
    score.textContent = `Scaled scores → shares · ${ws
      .slice(0, row + 1)
      .map((word, i) => `${word} ${num2(scores[i])} → ${pct(weights[i])}`)
      .join(' · ')}`;
    f.say({
      idea,
      closer,
      full: all
        ? `The highlighted row is ${b(ws[row])}. Its allowed scores become shares that sum to one.`
        : 'Softmax converts the allowed scores to shares of one whole.',
    });
    glide?.stop();
    if (!all) {
      const moves = paths
        .filter((p) => {
          if (p.r === row) return true;
          p.value = -1;
          p.el.style.opacity = '0';
          return false;
        })
        .map((p) => ({ p, from: p.value, to: weights[p.i] }));
      glide = UI.tween(host, 250, (t) => {
        for (const { p, from, to } of moves) {
          p.value = from + (to - from) * t;
          const share = Math.max(0, p.value);
          p.el.style.strokeWidth = `${1 + 9 * share}px`;
          p.el.style.opacity = String((0.2 + 0.8 * share) * Math.min(1, p.value + 1));
        }
      });
    }
  };
  const every = UI.btn(
    'Every look at once',
    () => {
      all = !all;
      draw();
    },
    'ghost',
  );
  UI.add(f.body, [
    h(
      'div.row',
      UI.seg<0 | 1>(
        [
          [sh, 'Animal head'],
          [sh === 0 ? 1 : 0, 'Other head'],
        ],
        sh,
        (v) => {
          head = v;
          draw();
        },
        { label: 'Which head' },
      ),
    ),
    every,
    calculation,
  ]);
  UI.add(f.side, [local, grid]);
  draw();
};

// Keep the last query and the bag of preceding words fixed.
const ORDERS = [CAT, 'sat the on cat the', 'the on sat cat the', 'cat the sat on the'];

export const order: Visual = (host) => {
  const f = UI.fig(host, { do: 'Wipe the position stamps, then shuffle the words', tag: 'real' });
  const on = model();
  const off = on.clone();
  off.w.fill(0, off.off.P, off.off.P + off.sz.P);
  const baseline = { on: on.next(CAT), off: off.next(CAT) };
  let stamps: 'on' | 'off' = 'on';
  let k = 0;
  const tk = UI.toks(CAT.split(' '), { blank: '?', sub: CAT.split(' ').map((_, i) => String(i + 1)) });
  const slots = [...tk.querySelectorAll('.tok:not(.blank)')];
  const bars = UI.bars(f.side, { lw: '4.2em' });
  const ref = h('div.note.depth-closer');
  const delta = h('div.note.depth-full');
  const draw = (): void => {
    const words = ORDERS[k].split(' ');
    tk.classList.toggle('wiped', stamps === 'off');
    slots.forEach((slot, i) => {
      slot.querySelector('.w')!.textContent = words[i];
      slot.querySelector('.s')!.textContent = stamps === 'on' ? String(i + 1) : '—';
      slot.className = `tok k-${LM.kind(words[i])}`;
    });
    const p = (stamps === 'on' ? on : off).next(words);
    const original = baseline[stamps];
    const top = LM.top(p, 1)[0];
    const mat = LM.id.mat;
    const items = UI.topItems(p, 5, 'mat');
    if (!items.some(({ t }) => t === 'mat')) items[items.length - 1] = { t: 'mat', p: p[mat], cls: 'hot' };
    const compare = Number(document.documentElement.dataset.depth) >= 2;
    bars.set(items.map((item) => ({ ...item, mark: compare && item.t === 'mat' ? original[mat] : null })));
    ref.textContent = `Line on “mat” · original order ${pct(original[mat])}`;
    const difference = (p[mat] - original[mat]) * 100;
    const max = Math.max(...p.map((value, i) => Math.abs(value - original[i]))) * 100;
    delta.textContent =
      stamps === 'on' ? `“mat” change · ${difference > 0 ? '+' : ''}${num2(difference)} pp` : `Largest change · ${num2(max)} pp`;
    const lead = `${b(top.w)} leads at ${b(pct(top.p))}.`;
    const explanation = stamps === 'on' ? 'Each position has a stamp.' : 'With stamps wiped, the last word sees the same bag of words.';
    f.say({
      idea: `${lead} ${explanation}`,
      closer: `${lead} Compare “mat” with the original order under the same stamp setting.`,
      full:
        stamps === 'on'
          ? 'The signed change subtracts the original “mat” chance from its current chance, in percentage points.'
          : 'The last “the” stays fixed, so the same query blends the same words. The distribution stays the same to rounding.',
    });
  };
  const seg = UI.seg<'on' | 'off'>(
    [
      ['on', 'On'],
      ['off', 'Wiped'],
    ],
    stamps,
    (v) => {
      stamps = v;
      draw();
    },
    { label: 'Position stamps' },
  );
  const shuffle = UI.btn(
    'Shuffle',
    () => {
      const moving = slots.slice(0, -1).map((slot) => slot.querySelector<HTMLElement>('.w')!);
      const before = new Map(moving.map((word) => [word.textContent, word.getBoundingClientRect().left]));
      moving.forEach((word) => word.getAnimations().forEach((animation) => animation.cancel()));
      k = (k + 1) % ORDERS.length;
      draw();
      if (UI.motion())
        moving.forEach((word) => {
          const distance = (before.get(word.textContent) ?? 0) - word.getBoundingClientRect().left;
          word.animate([{ transform: `translateX(${distance}px)` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
        });
    },
    'ghost',
  );
  UI.add(f.body, [tk, h('div.note.mt', 'Position stamps'), h('div.row', seg, shuffle)]);
  UI.add(f.side, [ref, delta]);
  host.querySelector('.fig-say')?.addEventListener('learn-depth', draw);
  draw();
};

export const eq1: Visual = (host) => {
  const f = UI.fig(host, { do: 'Step through the equation, one piece at a time', tag: 'real' });
  const fw = model().forward(LM.context(CAT));
  const ws = names(fw.ids.map(label));
  const a = subjHead();
  const t = fw.T - 1;
  const cat = ws.indexOf('cat');
  const scaled = Array.from(fw.sc[a][t]);
  const divisor = Math.sqrt(LM.DH);
  const raw = scaled.map((value) => value * divisor);
  const shares = fw.att[a][t];
  const peak = Math.max(...scaled);
  const numerators = scaled.map((value) => Math.exp(value - peak));
  const denominator = numerators.reduce((sum, value) => sum + value, 0);
  const coordinate = a * LM.DH;
  const q = fw.q[t][coordinate];
  const key = fw.k[cat][coordinate];
  const value = fw.v[cat][coordinate];
  const mix = Array.from(shares, (weight, i) => weight * fw.v[i][coordinate]);
  const result = fw.z[t][coordinate];
  const scoreRange = Math.max(...raw.map(Math.abs));
  const mixRange = Math.max(...mix.map(Math.abs));
  const parts = ['Score', 'Scale', 'Share', 'Mix'];
  const expressions = [
    `Match ≈ ${num2(raw[cat])}`,
    `${num2(raw[cat])} ÷ √${LM.DH} ≈ ${num2(scaled[cat])}`,
    `softmax → ${pct(shares[cat])}`,
    `blend ≈ ${num2(result)}`,
  ];
  const captions = [
    'Match each key with the query of the last “the”. Negative scores go left of zero.',
    `Divide the matches by √${LM.DH}. The same axis shows the gaps shrink. The paper’s head has 64, so it divides by 8.`,
    'Turn each scaled score into a share. Together the six shares add to one whole.',
    'Multiply each value by its share, then add the results. The bars show contributions to the first number in the blend.',
  ];
  const examples = [
    `cat’s key · ${LM.DH} products add to ${num2(raw[cat])}`,
    `cat’s score · divisor ≈ ${num2(divisor)}`,
    `cat’s share · ${num2(shares[cat] * 100)}%`,
    `cat hands over ${num2(value)} × ${num2(shares[cat])} ≈ ${num2(mix[cat])}`,
  ];
  const details = [
    `First product · ${num2(q)} × ${num2(key)} ≈ ${num2(q * key)}. Sum all ${LM.DH} products.`,
    `Divide by √${LM.DH} ≈ ${num2(divisor, 4)}. The signed axis is shared with Score.`,
    `Subtract max ${num2(peak)} first. cat: exp(${num2(scaled[cat] - peak)}) ≈ ${num2(numerators[cat], 4)}. Divide by the sum ${num2(denominator, 4)}.`,
    `First entry · cat contributes ${num2(mix[cat], 4)}, the rest ${num2(result - mix[cat], 4)}. Their sum is ${num2(result, 4)}.`,
  ];
  const axis = h('div.note');
  const expression = h('div.eq-expression');
  const example = h('div.note');
  const detail = h('div.eq-detail.note.depth-full');
  const rows = ws.map((word, i) => {
    const fill = h('i');
    const readout = h(i === cat ? 'span.v' : 'span.v.depth-closer');
    const track = h('span.tr', fill);
    return { fill, readout, track, el: h('div.bar-row', { cls: i === cat ? 'hot' : null }, h('span.t', word), track, readout) };
  });
  const catDetail = h('div.note.depth-closer', 'All marks use the last “the” as the query.');
  const draw = (step: number): void => {
    expression.textContent = expressions[step];
    example.textContent = examples[step];
    detail.textContent = details[step];
    const signed = step !== 2;
    const range = step === 3 ? mixRange : scoreRange;
    axis.textContent = step === 2 ? '0 → 100% share' : `−${num2(range)}  ·  0  ·  +${num2(range)}`;
    const values = [raw, scaled, shares, mix][step];
    rows.forEach(({ fill, track, readout }, i) => {
      const x = values[i];
      const size = signed ? (Math.abs(x) / range) * 50 : x * 100;
      track.classList.toggle('signed', signed);
      fill.style.left = signed ? `${x < 0 ? 50 - size : 50}%` : '0';
      fill.style.width = `${size}%`;
      readout.textContent = signed ? num2(x) : pct(x);
    });
    const closer = [
      'Read the signed match for each key against the last “the”. Cat’s bar is highlighted.',
      'Compare these values with Score. Every absolute value shrinks by the same factor.',
      'Compare the six shares. Rounding the labels to whole percentages can hide small shares.',
      'Read each signed contribution to the first entry. Cat’s share scales its own value before the sum.',
    ];
    const full = [
      'Follow the first query–key product for “cat”. The score combines every product.',
      'The displayed precision keeps the smaller scaled differences visible.',
      'Subtracting the same maximum keeps the exponentials small and leaves their ratios intact.',
      'Add the highlighted contribution to the sum of all other contributions to recover the first entry.',
    ];
    f.say({ idea: captions[step], closer: closer[step], full: full[step] });
  };
  const seg = UI.seg(
    parts.map((part, index) => [index, part] as const),
    0,
    draw,
    { label: 'Piece of the equation' },
  );
  UI.add(f.body, [seg, expression, example, catDetail, detail]);
  UI.add(f.side, [
    axis,
    h(
      'div.bars',
      { style: { '--lw': '3.6em' } },
      rows.map(({ el }) => el),
    ),
  ]);
  draw(0);
};
