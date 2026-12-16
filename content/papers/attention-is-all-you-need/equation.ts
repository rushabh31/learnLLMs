import * as LM from '@/model/engine';
import { UI, h, set } from '@/ui';
import type { Visual } from '@/visuals/define';
import { label, model, subjHead } from '@/visuals/shared';
import { attentionWorking, signedNumber, sum } from './maths';
import './equation.css';

const CAT = 'the cat sat on the';
const names = (words: string[]): string[] => words.map((w, i) => (w === 'the' ? (i === 1 ? 'the₁' : 'the₂') : w));

export const eq1: Visual = (host) => {
  const f = UI.fig(host, { do: 'How much of each word’s message reaches the last “the”?', tag: 'real' });
  const fw = model().forward(LM.context(CAT));
  const ws = names(fw.ids.map(label));
  const a = attentionWorking(fw, subjHead());
  const parts = ['Score', 'Scale', 'Share', 'Mix'];
  const n = signedNumber;
  const percent = (value: number): string => n(value * 100) + '%';
  const product = (value: number, precision = 2): string => (value < 0 ? `(${n(value, precision)})` : n(value, precision));
  const scoreRange = Math.max(...a.raw.map(Math.abs));
  const mixRange = Math.max(...a.mix.map(Math.abs));
  let selected = ws.indexOf('cat');
  let step = 0;

  const axis = h('div.note');
  const expression = h('div.eq-expression');
  const example = h('div.note');
  const detail = h('div.eq-detail.note.depth-full');
  const pairs = h('div.eq-pairs.depth-closer', { role: 'img' });
  const partition = h('div.eq-partition.depth-closer', { role: 'img' });
  const route = h('div.eq-route', { 'aria-hidden': 'true' });
  const rows = ws.map((word, i) => {
    const fill = h('i');
    const ghost = h('b.eq-ghost.depth-closer');
    const readout = h('span.v');
    const track = h('span.tr', fill, ghost);
    const el = h(
      'button.bar-row.eq-row',
      {
        type: 'button',
        'aria-label': i === 0 ? 'Start marker' : i === 1 ? 'First the' : i === ws.length - 1 ? 'Last the' : word,
        onclick: () => {
          selected = i;
          draw();
        },
      },
      h('span.t', word),
      track,
      readout,
    );
    return { fill, ghost, readout, track, el };
  });

  const draw = (): void => {
    const i = selected;
    const word = ws[i];
    const share = a.shares[i];
    const mix = a.mix[i];
    const key = a.keys[i];
    const value = a.values[i];
    const rest = a.mix.filter((_, j) => j !== i);
    const expressions = [
      `Match ≈ ${n(a.raw[i])}`,
      `${n(a.raw[i])} ÷ √${LM.DH} ≈ ${n(a.scaled[i])}`,
      `softmax → ${percent(share)}`,
      `blend ≈ ${n(a.result)}`,
    ];
    const examples = [
      '',
      `${word}’s score · divisor ≈ ${n(a.divisor)}`,
      `${word}’s share of the whole · ${percent(share)}`,
      `${word} hands over ${product(value)} × ${n(share)} ≈ ${n(mix)}`,
    ];
    const details = [
      `${product(a.question[0], 4)} × ${product(key[0], 4)} ≈ ${n(a.products[i][0], 4)}. Add the other seven (≈ ${n(sum(a.products[i].slice(1)), 4)}) → ${n(a.raw[i], 4)}.`,
      `√${LM.DH} ≈ ${n(a.divisor, 4)} in this head. The pale mark is where the score started.`,
      `exp(${n(a.scaled[i])} − ${n(a.peak)}) ≈ ${n(a.weights[i])}. Divide by ${n(a.total)} → ${percent(share)}.`,
      `First entry · ${n(mix)} from ${word}, ${n(sum(rest))} from the rest. Their sum is ${n(a.result)}.`,
    ];
    expression.textContent = expressions[step];
    example.textContent = examples[step];
    example.hidden = step === 0;
    detail.textContent = details[step];
    route.textContent = [
      'Last “the” → ' + word + '’s key',
      'Before scaling → after scaling',
      'Six positive shares → 100%',
      word + '’s message → blend',
    ][step];
    pairs.hidden = step !== 0;
    pairs.classList.toggle('depth-closer', step === 0);
    const pairRange = Math.max(...a.question.map(Math.abs), ...a.keys.flat().map(Math.abs));
    pairs.setAttribute('aria-label', a.question.map((value, j) => `Pair ${j + 1}: query ${n(value, 4)}, key ${n(key[j], 4)}`).join('. '));
    set(
      pairs,
      [a.question, key].map((values, j) =>
        h(
          'div.eq-pair-row',
          { 'aria-hidden': 'true' },
          h('span', j ? 'Key' : 'Query'),
          h(
            'div.eq-pair-slots',
            values.map((entry, k) =>
              h(
                'span.eq-pair-slot',
                { cls: k === 0 && 'chosen' },
                h('i', { cls: entry < 0 && 'negative', style: { height: `${(Math.abs(entry) / pairRange) * 47}%` } }),
              ),
            ),
          ),
        ),
      ),
    );
    partition.hidden = step !== 2;
    partition.classList.toggle('depth-closer', step === 2);
    partition.setAttribute('aria-label', ws.map((w, j) => `${w} ${percent(a.shares[j])}`).join(', '));
    set(
      partition,
      a.shares.map((x, j) => h('i', { class: j === i ? 'chosen' : null, style: { width: `${100 * x}%` } })),
    );
    const signed = step !== 2;
    const range = step === 3 ? mixRange : scoreRange;
    axis.textContent = signed ? `−${n(range)}  ·  0  ·  +${n(range)}` : '0 → 100% share';
    const values = [a.raw, a.scaled, a.shares, a.mix][step];
    rows.forEach(({ fill, ghost, track, readout, el }, j) => {
      const x = values[j];
      const size = signed ? (Math.abs(x) / range) * 50 : x * 100;
      track.classList.toggle('signed', signed);
      el.classList.toggle('hot', j === i);
      el.setAttribute('aria-pressed', String(j === i));
      fill.style.left = signed ? `${x < 0 ? 50 - size : 50}%` : '0';
      fill.style.width = `${size}%`;
      ghost.classList.toggle('depth-closer', step === 1);
      ghost.hidden = step !== 1 || document.documentElement.dataset.depth === '1';
      ghost.style.left = `${50 + (a.raw[j] / scoreRange) * 50}%`;
      readout.classList.toggle('depth-closer', j !== i);
      readout.hidden = j !== i && document.documentElement.dataset.depth === '1';
      readout.textContent = signed ? n(x) : percent(x);
    });
    const idea = [
      'Multiply matching entries, then add. Negative matches go left of zero.',
      `The gaps shrink. The paper’s head has 64, so it divides by 8.`,
      'Make the scores positive, then split one whole between the words.',
      'The selected word sends a share of its own message into the blend.',
    ];
    const closer = [
      'Match each question bar with the key bar below. Negative entries point down.',
      'Divide every match by the same amount. Compare the two endpoints.',
      'The highlighted slice and highlighted bar show the same share.',
      'A large share can carry a small or negative value.',
    ];
    const full = [
      'The first product and the other seven give the signed score.',
      'The model divides by the square root of the key width.',
      'Subtracting the same largest score leaves the ratios unchanged.',
      'Add the signed contributions to recover the first blended entry.',
    ];
    f.say({ idea: idea[step], closer: closer[step], full: full[step] });
  };

  const seg = UI.seg(
    parts.map((part, index) => [index, part] as const),
    0,
    (next) => {
      step = next;
      draw();
    },
    { label: 'Piece of the equation' },
  );
  f.body.append(seg, route, expression, example, pairs, partition, detail);
  f.side.append(
    axis,
    h(
      'div.bars',
      { style: { '--lw': '3.3em' } },
      rows.map(({ el }) => el),
    ),
  );
  draw();
};
