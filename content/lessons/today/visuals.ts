/**
 * Visuals for the lesson "today": how the toy model compares with the models people use now.
 * The copy and the published figures live in the tables at the top of this file.
 */
import { UI, h, s, set } from '@/ui';
import './figures.css';
import { defineVisuals } from '@/visuals/define';

/* ---------- recipe: the whole journey, stage by stage ---------- */

interface RecipeStage {
  title: string;
  /** what a real lab does at this stage */
  what: string;
  /** id of the lesson that covered it (used in the "Revisit" link) */
  lesson: string;
  /** that lesson's number, as shown to the learner */
  lessonNo: number;
  /** what the learner did at this stage */
  you: string;
}

const RECIPE: RecipeStage[] = [
  {
    title: 'Gather a library',
    what: 'Trillions of tokens of text, cut into numbered pieces.',
    lesson: 'tokens',
    lessonNo: 2,
    you: 'You did this with 344 short stories and a dictionary of 43 words.',
  },
  {
    title: 'Build the empty machine',
    what: 'A tower of blocks holding billions of random numbers.',
    lesson: 'inside',
    lessonNo: 5,
    you: 'Yours had one block and 3,643 numbers.',
  },
  {
    title: 'Pretrain',
    what: 'Guess the next token, measure the miss, nudge every number. Repeat for weeks.',
    lesson: 'pretrain',
    lessonNo: 8,
    you: 'You did it in a few seconds, and watched attention switch on by itself.',
  },
  {
    title: 'Teach it to chat',
    what: 'Fine-tune on conversations written as one token line.',
    lesson: 'assistant',
    lessonNo: 11,
    you: 'The same fine-tuning that moved your cat onto a ship.',
  },
  {
    title: 'Teach it taste',
    what: 'People compare answers, a scorer learns, the model follows on a leash.',
    lesson: 'prefer',
    lessonNo: 12,
    you: 'You were the judge, and saw what happens when the leash is too long.',
  },
  {
    title: 'Teach it to think',
    what: 'Reward working that ends in a correct answer.',
    lesson: 'reason',
    lessonNo: 13,
    you: 'You watched lazy guessing turn into careful steps.',
  },
  {
    title: 'Add eyes and tools',
    what: 'Patches join the token line, and software carries out requests.',
    lesson: 'see',
    lessonNo: 14,
    you: 'You cut a cat into patches. Tools are just below.',
  },
];

/* ---------- versus: our model next to a large published one ---------- */

interface CompareRow {
  label: string;
  /** the toy model built in this course */
  ours: string;
  /** the large model named in VERSUS.theirName */
  theirs: string;
}

const VERSUS = {
  theirName: 'Llama 3.1 405B',
};

const COMPARE: CompareRow[] = [
  { label: 'Numbers inside', ours: '3,643', theirs: '405 billion' },
  { label: 'Dictionary', ours: '43 tokens', theirs: 'about 128,000' },
  { label: 'Blocks in the tower', ours: '1', theirs: '126' },
  { label: 'Numbers per vector', ours: '16', theirs: '16,384' },
  { label: 'Reads at once', ours: '8 tokens', theirs: '128,000 tokens' },
  { label: 'Training text', ours: '2,287 tokens', theirs: '15 trillion+' },
  { label: 'Training hardware', ours: 'Your device', theirs: 'Up to 16K GPUs' },
];

/* ---------- window: how the work grows with the length of the text ---------- */

interface WindowStop {
  /** number of tokens being read */
  tokens: number;
  /** what that much text is; the part before a comma is used as the slider's value */
  label: string;
}

const WINDOW_STOPS: WindowStop[] = [
  { tokens: 8, label: 'our model' },
  { tokens: 100, label: 'a paragraph' },
  { tokens: 1000, label: 'a few pages' },
  { tokens: 10000, label: 'a long report' },
  { tokens: 128000, label: 'a whole book, the limit of Llama 3.1' },
  { tokens: 1000000, label: 'several books' },
];

/* ---------- tools: one tool call, step by step ---------- */

interface ToolStep {
  title: string;
  /** the text that appears on the token line at this step */
  text: string;
  /** the side its bubble slides in from: 1 = right (you, or software), -1 = left (the model) */
  from: 1 | -1;
  /** the explanation under the visual */
  say: string;
}

const TOOL_STEPS: ToolStep[] = [
  {
    title: 'You ask',
    from: 1,
    text: 'What is 3,643 × 111?',
    say: 'A model that guesses tokens is unreliable at exact arithmetic. It may produce a number that looks right and is wrong.',
  },
  {
    title: 'The model writes a request',
    from: -1,
    text: '<|tool|> calculator: 3643 * 111 <|end|>',
    say:
      'It has been trained to know when it needs help. So in place of an answer it writes a request, in a format the app understands. ' +
      'These are ordinary tokens.',
  },
  {
    title: 'Ordinary software runs it',
    from: 1,
    text: '404373',
    say: 'The app spots the request, stops the model and runs a real calculator. No guessing is involved in this step.',
  },
  {
    title: 'The result joins the token line',
    from: 1,
    text: '<|result|> 404373 <|end|>',
    say: 'The result is pasted into the conversation as more tokens. Now the model can look back at it, like anything else on the line.',
  },
  {
    title: 'The model answers',
    from: -1,
    text: '3,643 × 111 = 404,373.',
    say:
      'The model reads the result and writes the reply. Searching the web, reading a file and running code all work the same way: ' +
      'write a request, let software act, read the result.',
  },
];

export default defineVisuals({
  recipe: (host) => {
    const f = UI.fig(host, { do: 'Tap each stage of the recipe', tag: 'The whole journey', cols: '1.45fr 1fr' });
    /** index of the open stage */
    let k = 2;
    const witness = h('div.pad.recipe-witness');
    const moves = [
      ['Raw text', 'Token IDs'],
      ['Architecture', 'Initial weights'],
      ['Token examples', 'Pretrained weights'],
      ['Chat turns', 'Chat-tuned weights'],
      ['Ranked replies', 'Preference-tuned weights'],
      ['Attempts and rewards', 'Updated policy'],
      ['Pixels and requests', 'Vectors and tool results'],
    ];
    const draw = (): void => {
      const r = RECIPE[k];
      const [input, output] = moves[k];
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(k === i)));
      set(witness, h('b', r.title), h('div.stage-example', h('span', input), '→', h('span', output)), h('p', r.what));
      UI.trace(witness);
      const root = document.documentElement.dataset.root ?? '../../';
      const link = ' <a href="' + root + 'lessons/' + r.lesson + '/">Lesson ' + r.lessonNo + '</a>';
      witness.append(
        h('p.note.depth-closer', { html: link }),
        h('p.note.depth-full', k === 0 ? 'Training input' : k === 6 ? 'Runtime context' : 'Model weights'),
      );
      f.say({
        idea: r.you,
        closer: input + ' → ' + output + '.',
        full:
          k === 0
            ? 'Prepares inputs for training.'
            : k === 1
              ? 'Initialises weights.'
              : k === 6
                ? 'At use time, this updates the context.'
                : 'Training changes weights.',
      });
    };
    const buttons = RECIPE.map((r, i) =>
      h(
        'button',
        {
          type: 'button',
          onclick: () => {
            k = i;
            draw();
          },
        },
        r.title,
      ),
    );
    f.body.append(h('div.recipe-stops', buttons));
    f.side.append(witness);
    draw();
  },

  versus: (host) => {
    const f = UI.fig(host, { do: 'The same parts, at two sizes', tag: 'Published sizes', cols: '2.2fr 1fr' });
    const pairs = [
      [3643, 405e9],
      [43, 128000],
      [1, 126],
      [16, 16384],
      [8, 128000],
      [2287, 15e12],
    ];
    const witness = h('div.pad.versus-witness');
    const track = h('div.versus-track.depth-closer', h('i'), h('i'));
    const caption = h('b');
    const metric = h('span.note.depth-full');
    witness.append(caption, track, metric);
    const rows = COMPARE.map((r, i) => {
      const b = h('button', { type: 'button', onclick: () => draw(i) }, r.label);
      return h('tr', h('td', b), h('td.me', r.ours), h('td', r.theirs));
    });
    const draw = (i: number): void => {
      const r = COMPARE[i];
      const pair = pairs[i];
      rows.forEach((row, j) => (row.querySelector('button') as HTMLButtonElement).setAttribute('aria-pressed', String(i === j)));
      if (pair) witness.insertBefore(track, metric);
      else track.remove();
      caption.textContent = r.label;
      metric.textContent = pair ? '≈' + UI.big(pair[1] / pair[0]) + '× ours' : 'Up to 16K GPUs';
      if (pair) {
        const [a, b] = pair;
        [...track.children].forEach((el, j) => ((el as HTMLElement).style.left = 5 + (90 * Math.log10(pair[j])) / 14 + '%'));
        f.say({
          idea: r.label + ' grew in Llama 3.1 405B.',
          closer: UI.big(b / a) + '× on a shared log ruler.',
          full: r.theirs + ' ÷ ' + r.ours + ' ≈ ' + UI.big(b / a) + '×.',
        });
      } else {
        f.say({
          idea: 'Our model runs on your device.',
          closer: r.ours + ' compared with ' + r.theirs + '.',
          full: 'Llama training used up to 16K H100 GPUs.',
        });
      }
      if (pair) UI.trace(track);
    };
    f.body.append(h('table.cmp', h('thead', h('tr', h('th', ''), h('th', 'Ours'), h('th', VERSUS.theirName))), h('tbody', rows)));
    f.side.append(witness);
    draw(0);
  },

  window: (host) => {
    const f = UI.fig(host, { do: 'Slide: how much text is the model reading?', tag: 'Real maths', say: 'right' });
    const group = h('p.window-group.depth-closer');
    const bracket = s('path', { class: 'depth-closer window-bracket', d: 'M110 132v4h118v-4' });
    const totalPairs = s('text', { class: 'svgm depth-full', x: 337, y: 120, 'text-anchor': 'end' });
    const W = 340;
    const H = 150;
    const svg = s('svg', {
      viewBox: `0 0 ${W} ${H}`,
      width: '100%',
      role: 'img',
      'aria-label': 'Every token looks back at every earlier token',
    });
    const st = h('div.stat.mt');

    // the triangle for our 8 tokens: row r is one token, and its squares are the tokens it looks back at
    const tri: SVGRectElement[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c <= r; c++) {
        tri.push(
          s('rect', {
            x: 110 + c * 15,
            y: 12 + r * 15,
            width: 13,
            height: 13,
            rx: 3,
            fill: r === 7 ? 'var(--mark)' : 'var(--fill)',
            stroke: 'var(--ink)',
            'stroke-width': 1,
          }),
        );
      }
    }
    set(
      svg,
      tri,
      bracket,
      totalPairs,
      s('text', { class: 'svgm', x: 106, y: 76, 'text-anchor': 'end' }, 'each token ↓'),
      s('text', { class: 'svgm', x: 110, y: 146 }, 'looks back at these →'),
    );

    const draw = (i: number): void => {
      const n = WINDOW_STOPS[i].tokens;
      const looks = (n * (n + 1)) / 2;
      set(
        st,
        h('div', h('b', n < 1e6 ? UI.num(n) : '1 million'), h('span', 'tokens: ' + WINDOW_STOPS[i].label)),
        h('div', h('b', looks < 1e6 ? UI.num(looks) : UI.big(looks)), h('span', 'look-backs per attention head')),
        h('div', h('b', i ? UI.big(looks / 36) + '×' : '1×'), h('span', 'the pairs at 8 tokens')),
      );
      totalPairs.textContent = UI.big(looks) + ' pairs';
      group.textContent = i ? 'Grouped view of ' + UI.num(n) + ' positions' : 'Last row: 7 earlier positions + itself';
      svg.setAttribute('aria-label', group.textContent);
      UI.trace(svg);
      f.say({
        idea: 'The last position attends to ' + UI.num(n) + ' positions including itself.',
        closer: UI.big(looks) + ' allowed pairs per head across all positions.',
        full: UI.num(n) + ' × ' + UI.num(n + 1) + ' ÷ 2 = ' + UI.num(looks) + ' pairs. Eight positions give 36.',
      });
    };

    const sl = UI.slider({
      label: 'Length of the text',
      min: 0,
      max: 5,
      step: 1,
      value: 0,
      fmt: (v) => WINDOW_STOPS[Math.round(v)].label.split(',')[0],
      on: (v) => draw(Math.round(v)),
    });
    UI.add(f.body, [sl.el, st]);
    f.side.appendChild(h('div.pad', svg, group));
    draw(0);
  },

  tools: (host) => {
    const f = UI.fig(host, { do: 'Follow one tool call, step by step', tag: 'sketch', cols: '2fr 1fr' });
    /** index of the step being shown */
    let k = 0;

    const flow = h('div.flow');
    const pips = h('div.pips');

    const draw = (): void => {
      const step = TOOL_STEPS[k];
      const modelLane = k === 1 || k === 3 || k === 4;
      const payload = h('p.mono', step.text);
      const artifact = h(
        'div.tool-packet',
        h('b', step.title),
        payload,
        h('small.depth-full', ['User input', 'Generated call', 'External output', 'Inserted context', 'Generated reply'][k]),
      );
      if (k > 0 && k < 4) artifact.append(h('small.depth-closer', k === 1 ? '→ Calculator' : '← Tool result'));
      set(
        flow,
        h('div.tool-lane', h('b', 'Conversation'), modelLane || k === 0 ? artifact : null),
        h('div.tool-lane', h('b', 'Calculator'), k === 2 ? artifact : null),
      );
      UI.trace(payload);
      set(
        pips,
        TOOL_STEPS.map((_, i) => h('i' + (i === k ? '.on' : ''))),
      );
      back.disabled = k === 0;
      next.textContent = k === TOOL_STEPS.length - 1 ? 'Start over' : 'Next step';
      f.say({
        idea: step.title + '.',
        closer: [
          'You provide 3,643 and 111.',
          'The request carries 3643 × 111.',
          'The calculator returns 404373.',
          'The number 404373 becomes input context.',
          'The response gives 404,373.',
        ][k],
        full: step.say,
      });
    };

    const back = UI.btn(
      'Back',
      () => {
        if (k) {
          k--;
          draw();
        }
      },
      'ghost sm',
    );
    const next = UI.btn(
      'Next step',
      () => {
        k = k === TOOL_STEPS.length - 1 ? 0 : k + 1;
        draw();
      },
      'go',
    );
    UI.add(f.body, [flow, h('div.steps.mt2', back, pips, next)]);
    draw();
  },
});
