/**
 * Visuals for the lesson "today": how the toy model compares with the models people use now.
 * The copy and the published figures live in the tables at the top of this file.
 */
import { UI, h, s, set } from '@/ui';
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
  say:
    'Every row is the same idea at a different size. Nothing in the right-hand column works in a way you have not already seen. ' +
    'It is about <b>111 million times</b> more numbers, not a different kind of machine.',
};

const COMPARE: CompareRow[] = [
  { label: 'Numbers inside', ours: '3,643', theirs: '405 billion' },
  { label: 'Dictionary', ours: '43 tokens', theirs: 'about 128,000 tokens' },
  { label: 'Blocks in the tower', ours: '1', theirs: '126' },
  { label: 'Numbers per vector', ours: '16', theirs: '16,384' },
  { label: 'Reads at once', ours: '8 tokens', theirs: '128,000 tokens' },
  { label: 'Training text', ours: '2,287 tokens', theirs: 'over 15 trillion tokens' },
  { label: 'Training took', ours: 'seconds, on your device', theirs: 'over 16,000 high-end graphics chips' },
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
  /** the explanation under the visual */
  say: string;
}

const TOOL_STEPS: ToolStep[] = [
  {
    title: 'You ask',
    text: 'What is 3,643 × 111?',
    say: 'A model that guesses tokens is unreliable at exact arithmetic. It may produce a number that looks right and is wrong.',
  },
  {
    title: 'The model writes a request',
    text: '<|tool|> calculator: 3643 * 111 <|end|>',
    say:
      'It has been trained to know when it needs help. So in place of an answer it writes a request, in a format the app understands. ' +
      'These are ordinary tokens.',
  },
  {
    title: 'Ordinary software runs it',
    text: '404373',
    say: 'The app spots the request, stops the model and runs a real calculator. No guessing is involved in this step.',
  },
  {
    title: 'The result joins the token line',
    text: '<|result|> 404373 <|end|>',
    say: 'The result is pasted into the conversation as more tokens. Now the model can look back at it, like anything else on the line.',
  },
  {
    title: 'The model answers',
    text: '3,643 × 111 = 404,373.',
    say:
      'The model reads the result and writes the reply. Searching the web, reading a file and running code all work the same way: ' +
      'write a request, let software act, read the result.',
  },
];

export default defineVisuals({
  recipe: (host) => {
    const f = UI.fig(host, { do: 'Tap each stage of the recipe', tag: 'The whole journey' });
    /** index of the open stage */
    let k = 2;
    const tl = h('div.tl');

    const draw = (): void => {
      set(
        tl,
        RECIPE.map((r, i) =>
          h(
            'button' + (i === k ? '.on' : ''),
            {
              type: 'button',
              'aria-pressed': i === k ? 'true' : 'false',
              onclick: () => {
                k = i;
                draw();
              },
            },
            h('span.tn', i + 1),
            h('b', r.title),
            i === k ? h('small', r.what) : null,
          ),
        ),
      );
      f.say(RECIPE[k].you + ' <a href="#' + RECIPE[k].lesson + '">Revisit lesson ' + RECIPE[k].lessonNo + '</a>');
    };

    UI.add(f.body, [tl]);
    draw();
  },

  versus: (host) => {
    const f = UI.fig(host, { do: 'The same parts, at two sizes', tag: 'Published sizes', wide: true });
    const t = h(
      'table.cmp',
      h('thead', h('tr', h('th', ''), h('th', 'Ours'), h('th', VERSUS.theirName))),
      h(
        'tbody',
        COMPARE.map((r) => h('tr', h('td', r.label), h('td.me', r.ours), h('td', r.theirs))),
      ),
    );
    UI.add(f.body, [h('div', { style: { 'overflow-x': 'auto' } }, t)]);
    f.say(VERSUS.say);
  },

  window: (host) => {
    const f = UI.fig(host, { do: 'Slide: how much text is the model reading?', tag: 'Real maths' });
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
            fill: 'var(--mark)',
            stroke: 'var(--ink)',
            'stroke-width': 1,
          }),
        );
      }
    }
    set(
      svg,
      tri,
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
        h('div', h('b', i ? UI.big(looks / 36) + '×' : '1×'), h('span', 'the work of our 8 tokens')),
      );
      f.say(
        i === 0
          ? 'Our 8 tokens: the last one looks back at 8, the one before at 7, and so on. That is the triangle above, 36 look-backs in all.'
          : 'The triangle keeps its shape and grows in both directions. <b>Twice the text is about four times the work</b>, ' +
              'in every head of every block. This is why long conversations are slower and cost more, ' +
              'and why every model has a limit on how much it can read at once.',
      );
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
    UI.add(f.body, [sl.el, h('div.pad.mt', svg), st]);
    draw(0);
  },

  tools: (host) => {
    const f = UI.fig(host, { do: 'Follow one tool call, step by step', tag: 'sketch' });
    /** index of the step being shown */
    let k = 0;
    const flow = h('div.flow');
    const pips = h('div.pips');

    const draw = (): void => {
      set(
        flow,
        TOOL_STEPS.slice(0, k + 1).map((st, i) => [
          i ? h('div.jn') : null,
          h(
            'div.st' + (i === k ? '.on' : ''),
            h('span.n', i + 1),
            h('span', h('b', st.title), h('small.mono', { style: { 'word-break': 'break-word' } }, st.text)),
          ),
        ]),
      );
      set(
        pips,
        TOOL_STEPS.map((_, i) => h('i' + (i === k ? '.on' : ''))),
      );
      back.disabled = k === 0;
      next.textContent = k === TOOL_STEPS.length - 1 ? 'Start over' : 'Next step';
      f.say(TOOL_STEPS[k].say);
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
