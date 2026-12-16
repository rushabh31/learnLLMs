import { h, s, set, UI } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { analogy, direction, goal, mean, neighbors, offset, results, sentence, sum, vector, type V } from './model';
import './figures.css';

const list = (v: V): string => `[${v.join(', ')}]`;
const fmt = (x: number): string => Number(x.toFixed(3)).toString();
const nearer = (copy: string): HTMLElement => h('div.depth-closer.w2-detail', copy);
const full = (copy: string): HTMLElement => h('div.depth-full.w2-detail', copy);

function tour(last: number, draw: (step: number, animate: boolean) => void) {
  let step = 0;
  const count = h('span', { 'aria-label': 'Current step' });
  function move(nextStep: number): void {
    const animate = nextStep === step + 1;
    step = nextStep;
    count.textContent = `${step + 1}/${last + 1}`;
    count.setAttribute('aria-label', `Step ${step + 1} of ${last + 1}`);
    const focused = document.activeElement;
    back.disabled = step === 0;
    next.disabled = step === last;
    if (back.disabled && focused === back) next.focus();
    if (next.disabled && focused === next) restart.focus();
    draw(step, animate);
  }
  const back = UI.btn('Back', () => move(step - 1), 'sm ghost');
  const next = UI.btn('Next', () => move(step + 1), 'sm go');
  const restart = UI.btn('Restart', () => move(0), 'sm ghost');
  return { el: h('div.w2-controls', count, back, next, restart), reset: () => move(0), refresh: () => draw(step, false) };
}

function slider(name: string, min: number, max: number, value: number, update: (value: number) => void): HTMLElement {
  const output = h('output', String(value));
  const input = h('input', { type: 'range', min, max, value, 'aria-label': name });
  input.addEventListener('input', () => {
    output.textContent = input.value;
    update(+input.value);
  });
  return h('label.w2-slider', h('span', name), input, output);
}

function windowDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Watch the words teach each other' });
  const stage = h('div.w2-stage');
  let radius = 1;
  const guide = tour(3, (step, animate) => {
    const skip = step === 3;
    const positions = neighbors(radius);
    const tray = h('div.w2-tray', { cls: animate ? 'w2-slide' : null });
    if (skip) tray.append(...positions.map((i) => h('span.w2-chip', `sat → ${sentence[i]}`)));
    else if (step) tray.append(...positions.map((i) => h('span.w2-chip', `${sentence[i]} ${list(vector(sentence[i]))}`)));
    const action = ['Hide the centre', 'Collect the neighbours', 'Reveal the training answer', 'Turn the task around'][step];
    set(
      stage,
      h('strong', action),
      h(
        'div.w2-sentence',
        ...sentence.map((word, i) =>
          h('span.w2-chip', { cls: i === 2 || positions.includes(i) ? 'w2-selected' : null }, i === 2 && step < 2 ? '▯' : word),
        ),
      ),
      step > 0 ? tray : null,
      step === 2 ? h('div', 'Shared tray → known answer “sat”') : null,
      nearer(skip ? `${positions.length} separate prediction pairs` : 'One centre word to predict'),
      full(
        `Centre w(t) = sat. Window R = ${radius}. ${positions.map((i) => `w(t${i - 2 > 0 ? '+' : '−'}${Math.abs(i - 2)}) = ${sentence[i]}`).join(' · ')}`,
      ),
    );
    f.say({
      idea: [
        'Which word belongs in the empty spot?',
        'Each neighbour sends its two numbers to one tray.',
        'The text gives us “sat” as the answer.',
        'Now “sat” is the clue for each neighbouring word.',
      ][step],
      closer: skip ? 'Both occurrences count when you widen the window.' : 'The two-number strips are invented for the drawing.',
      full: skip
        ? 'R is the sampled radius. Both sides use that same radius.'
        : 't is the centre position. CBOW shares one projection tray.',
    });
  });
  f.body.append(
    slider('Window radius', 1, 2, radius, (value) => {
      radius = value;
      guide.refresh();
    }),
    guide.el,
  );
  f.side.append(stage);
  guide.reset();
}

function strip(value: number): HTMLElement {
  return h('span.w2-strip', { style: { '--cells': Math.abs(value) }, cls: value < 0 ? 'w2-negative' : null }, fmt(value));
}

function averageDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Add and share invented clues' });
  let cat = 4;
  let radius = 1;
  let swapped = false;
  const stage = h('div.w2-stage');
  const guide = tour(4, (step, animate) => {
    const words = neighbors(radius).map((i) => sentence[i]);
    if (swapped) words.reverse();
    const rows = words.map((word) => vector(word, cat));
    const average = mean(rows);
    const lane = step === 2 || step === 4 ? 1 : 0;
    const total = sum(rows, lane);
    const shared = step >= 3;
    const action = ['Look up the rows', 'Add the first lane', 'Add the second lane', 'Share the first total', 'Share the second total'][
      step
    ];
    set(
      stage,
      h('strong', action),
      h('div.w2-sentence', ...words.map((word, i) => h('span.w2-chip', `${word} ${list(rows[i])}`))),
      step === 0
        ? null
        : h(
            'div.w2-line',
            { cls: animate ? 'w2-slide' : null },
            ...(shared ? rows.map(() => h('span.w2-chip', strip(average[lane]))) : rows.map((row) => strip(row[lane]))),
          ),
      step > 0
        ? h(
            'div',
            shared
              ? `${fmt(total)} ÷ ${rows.length} places = ${fmt(average[lane])} per place`
              : `${rows.map((row) => fmt(row[lane])).join(' + ')} = ${total}`,
          )
        : null,
      step === 4 ? h('strong', `Average ${list(average)}`) : null,
      nearer(swapped ? `Before swap: ${list(average)} · after: ${list(average)}` : `${rows.length} slots · one row per slot`),
      full(
        step === 0
          ? 'vᵢ is the row at slot i.'
          : `Lane j = ${lane + 1}. ${shared ? 'Σvᵢⱼ ÷ n, the number of slots.' : 'Σ means add entries vᵢⱼ across slots i.'}`,
      ),
    );
    f.say({
      idea:
        step === 4
          ? 'Swap the order, then change cat’s first number. Which result moves?'
          : 'Each position contributes its own copy of the word’s row.',
      closer: radius === 1 ? 'Cat and on each fill one slot.' : 'Each “the” uses the same row.',
      full: 'Repeat for every lane.',
    });
  });
  f.body.append(
    slider('Cat’s first entry', -4, 6, cat, (value) => {
      cat = value;
      guide.refresh();
    }),
    slider('Clue radius', 1, 2, radius, (value) => {
      radius = value;
      guide.refresh();
    }),
    UI.btn(
      'Swap clues',
      () => {
        swapped = !swapped;
        guide.refresh();
      },
      'sm ghost',
    ),
    guide.el,
  );
  f.side.append(stage);
  guide.reset();
}

function evidenceDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Published results', do: 'Compare the two columns in Table 3' });
  const stage = h('div.w2-stage');
  function draw(key: keyof typeof results): void {
    const [cbow, skip] = results[key];
    const difference = skip - cbow;
    set(
      stage,
      h('strong', key === 'Meaning' ? 'Athens : Greece → Oslo : ?' : 'easy : easiest → lucky : ?'),
      h('div.w2-axis', h('span', '0%'), h('span', '100%')),
      ...[
        [cbow, 'CBOW'],
        [skip, 'Skip-gram'],
      ].map(([value, name]) =>
        h(
          'div.w2-result',
          h('span', `${name} · ${value}%`),
          h(
            'div.w2-ruler',
            h('div', { style: { width: `${value}%` } }),
            h('span.depth-closer.w2-marker', { style: { left: `${value}%` } }),
          ),
        ),
      ),
      h(
        'div.depth-full.w2-ruler',
        h('div.w2-gap', { style: { 'margin-left': `${Math.min(cbow, skip)}%`, width: `${Math.abs(difference)}%` } }),
      ),
      full(`${skip} − ${cbow} = ${difference > 0 ? '+' : ''}${difference} percentage points`),
    );
    f.say({
      idea: key === 'Meaning' ? 'Skip-gram got more meaning questions right.' : 'CBOW got more grammar questions right.',
      closer: 'Both models use 640 entries per word and the same training data.',
      full: 'The signed gap subtracts CBOW’s percent from skip-gram’s percent on this category.',
    });
  }
  f.body.append(
    UI.seg(
      [
        ['Meaning', 'Meaning'],
        ['Grammar', 'Grammar'],
      ],
      'Meaning',
      draw,
      { label: 'Question type' },
    ),
  );
  f.side.append(stage);
  draw('Meaning');
}

function arrowDemo(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Maths on invented inputs', do: 'Move an arrow to a new word' });
  const stage = h('div.w2-stage');
  let height = 3;
  let candidate: 'smallest' | 'smaller' = 'smallest';
  const xy = ([x, y]: V): V => [66 + x * 25, 120 - y * 25];
  function line(from: V, to: V, cls: string): SVGElement {
    const [x1, y1] = xy(from);
    const [x2, y2] = xy(to);
    return s('line', { x1, y1, x2, y2, class: cls });
  }
  function arrow(from: V, to: V, cls: string): SVGElement {
    const [x, y] = xy(to);
    return s(
      'g',
      { class: cls },
      line(from, to, 'w2-vector'),
      s('path', { d: `M${x - 4} ${y + 6} L${x} ${y} L${x + 4} ${y + 6}`, class: 'w2-vector' }),
    );
  }
  function dot(text: string, point: V, dx = 5, dy = 3): SVGElement {
    const [x, y] = xy(point);
    return s('g', null, s('circle', { cx: x, cy: y, r: 3 }), s('text', { x: x + dx, y: y + dy }, text));
  }
  const guide = tour(11, (step, animate) => {
    const start = analogy.big;
    const biggest: V = [1, height];
    const target = goal(height);
    const choice = analogy[candidate];
    const d = direction(target, choice);
    const origin: V = [0, 0];
    const steps = [
      ['Find the gap', `${height} − 1 = ${offset(height)[1]} squares up.`],
      ['Move the same arrow', `From small, climb ${offset(height)[1]} to ${list(target)}.`],
      ['Multiply the rightward entries', `${target[0]} × ${choice[0]} = ${d.products[0]}`],
      ['Multiply the upward entries', `${target[1]} × ${choice[1]} = ${d.products[1]}`],
      ['Add both products', `${d.products.join(' + ')} = ${d.dot}`],
      [
        'Build two squares for the landing point',
        `${target[0]} × ${target[0]} = ${d.aSquares[0]} · ${target[1]} × ${target[1]} = ${d.aSquares[1]}`,
      ],
      ['Find its length', `Add areas to get ${d.aArea}. A square with that area has side ${fmt(d.aLength)}.`],
      [
        'Build two squares for the candidate',
        `${choice[0]} × ${choice[0]} = ${d.bSquares[0]} · ${choice[1]} × ${choice[1]} = ${d.bSquares[1]}`,
      ],
      ['Find the candidate length', `Add areas to get ${d.bArea}. A square with that area has side ${fmt(d.bLength)}.`],
      ['Multiply the lengths', `${fmt(d.aLength)} × ${fmt(d.bLength)} ≈ ${fmt(d.denominator)}`],
      ['Divide by the length product', `${d.dot} ÷ ${fmt(d.denominator)} ≈ ${fmt(d.score)}`],
      [
        'Check the other candidate',
        `smallest ${fmt(direction(target, analogy.smallest).score)} · smaller ${fmt(direction(target, analogy.smaller).score)}`,
      ],
    ];
    const [title, arithmetic] = steps[step];
    const map = s(
      'svg',
      {
        viewBox: '0 0 245 136',
        role: 'img',
        'aria-label': `Word map. biggest ${list(biggest)}, small ${list(analogy.small)}, landing point ${list(target)}`,
      },
      ...[0, 1, 2, 3, 4].flatMap((i) => [line([0, i], [4, i], 'w2-grid'), line([i, 0], [i, 4], 'w2-grid')]),
      arrow(start, biggest, ''),
      step > 0 ? arrow(analogy.small, target, animate && step === 1 ? 'w2-slide' : '') : null,
      dot('0', origin, -12, 3),
      dot('big', start, -27, 3),
      dot('biggest', biggest, -62, 3),
      dot('small', analogy.small, 5, 14),
      dot('smallest', analogy.smallest, 7, -8),
      dot('smaller', analogy.smaller, 8),
      step > 0 ? dot('land', target, 7, -5) : null,
    );
    const rays = s(
      'svg',
      { viewBox: '0 0 245 132', role: 'img', 'aria-label': `Rays from zero to ${candidate} and the landing point` },
      line(origin, target, 'w2-vector'),
      line(origin, choice, 'w2-ray'),
      dot('0', origin, -14),
      dot('land', target, 5, -5),
      dot(candidate, choice, 5),
    );
    const axes = step === 2 || step === 3;
    const area = step >= 5 && step <= 8;
    const lengths = step >= 7 ? choice : target;
    const operand = step === 2 ? 0 : 1;
    set(
      stage,
      h('strong', title),
      step < 2 ? map : step === 11 ? h('div', rays) : null,
      axes ? h('div.w2-line', { cls: animate ? 'w2-slide' : null }, strip(target[operand]), h('b', '×'), strip(choice[operand])) : null,
      area
        ? h(
            'div.w2-line',
            { cls: animate ? 'w2-slide' : null },
            ...lengths.map((entry) => h('span.w2-square', { style: { '--side': entry } }, `${entry} × ${entry}`)),
          )
        : null,
      step === 4 ? h('div.w2-line', strip(d.products[0]), strip(d.products[1])) : null,
      step >= 9
        ? h(
            'div.w2-line',
            { cls: animate ? 'w2-slide' : null },
            h('span.w2-chip', `Match sum ${d.dot}`),
            h('span.w2-chip', `Length product ${fmt(d.denominator)}`),
          )
        : null,
      h('div', arithmetic),
      nearer(step === 0 ? 'Gap starts at big.' : `Landing ${list(target)} · ${candidate} ${list(choice)}`),
      full(
        step < 2
          ? `biggest − big = ${list(offset(height))}`
          : step === 11
            ? 'Similarity = (aₓ × bₓ + aᵧ × bᵧ) ÷ (|a| × |b|)'
            : [
                'aₓ × bₓ',
                'aᵧ × bᵧ',
                'a · b',
                'aₓ² and aᵧ²',
                '|a| = √(aₓ² + aᵧ²)',
                'bₓ² and bᵧ²',
                '|b| = √(bₓ² + bᵧ²)',
                '|a| × |b|',
                '(a · b) ÷ (|a| × |b|)',
              ][step - 2],
      ),
    );
    const captions = [
      ['Change “biggest” to adjust the gap.', 'Count up from big.', 'Subtract the starting position.'],
      ['Carry the same arrow to small.', 'The gap stays the same.', 'Add the gap to small’s position.'],
      ['Pair the rightward entries.', 'Multiply the two widths.', 'aₓ and bₓ are the rightward entries.'],
      ['Pair the upward entries.', 'Multiply the two heights.', 'aᵧ and bᵧ are the upward entries.'],
      ['Join the two products.', 'The two matches make one total.', 'a · b names this match sum.'],
      ['Square each landing entry.', 'These tiles show the two areas.', 'a is the landing ray.'],
      ['Measure the landing ray.', 'Take the side of the combined area.', '|a| is the landing ray’s length.'],
      ['Square each candidate entry.', 'These tiles show its two areas.', 'b is the candidate ray.'],
      ['Measure the candidate ray.', 'Take the side of its combined area.', '|b| is the candidate ray’s length.'],
      ['Multiply the two lengths.', 'Use that product as the divisor.', '|a| and |b| are the ray lengths.'],
      ['Scale the match by the lengths.', 'Divide by the length product.', 'A score of one means the same direction.'],
      ['Compare the two rays from zero.', 'Change the candidate to compare directions.', 'A bigger score means a closer direction.'],
    ];
    const [idea, closer, fullCopy] = captions[step];
    f.say({ idea, closer, full: fullCopy });
  });
  f.body.append(
    slider('Height of “biggest”', 2, 4, height, (value) => {
      height = value;
      guide.refresh();
    }),
    UI.seg(
      [
        ['smallest', 'smallest'],
        ['smaller', 'smaller'],
      ],
      candidate,
      (value) => {
        candidate = value;
        guide.refresh();
      },
      { label: 'Candidate to compare' },
    ),
    guide.el,
  );
  f.side.append(stage);
  guide.reset();
}

export default defineVisuals({
  'word2vec-window': windowDemo,
  'word2vec-average': averageDemo,
  'word2vec-evidence': evidenceDemo,
  'word2vec-arrow': arrowDemo,
});
