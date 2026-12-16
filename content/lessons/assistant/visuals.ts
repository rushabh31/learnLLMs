/**
 * Visuals for the lesson "assistant": from autocomplete to assistant.
 * Both are illustrations: this stage needs a model that already knows a lot.
 */
import { UI, h, set, type Child, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';

/** Text the model added, shown with the yellow marker. */
const mark = (t: string): HTMLElement => h('span.nw-w', t);

/* ---------- base-vs: the same question before and after chat training ---------- */

type Stage = 'base' | 'chat';

const BASE_VS = {
  question: 'What do cats like to eat?',
  /** what a pretrained-only model adds after the question */
  continuation: 'What do dogs like to eat? Find out in our complete guide to feeding your pet, with tips from…',
  /** what the chat-trained model replies */
  answer: 'Mostly meat. Cats are carnivores, so fish and chicken are favourites. Fresh water matters too.',
  sayBase:
    'Nothing is broken. On the web, a question like this is often the start of an article, so the most likely continuation is more article. ' +
    'The yellow part is what the model added.',
  sayChat:
    'Same machine, same next-token guessing. It has now seen many thousands of conversations, ' +
    'so the most likely continuation of a question has become an answer.',
};

/* ---------- template: one chat, three ways of looking at it ---------- */

type Speaker = 'u' | 'a';
type View = 'you' | 'model' | 'graded';

interface Turn {
  /** 'u' = the user, 'a' = the assistant */
  who: Speaker;
  /** the turn as tokens separated by spaces (punctuation is its own token) */
  text: string;
}

const TURNS: Turn[] = [
  { who: 'u', text: 'What do cats like to eat ?' },
  { who: 'a', text: 'Mostly meat . Fish is a favourite .' },
  { who: 'u', text: 'And dogs ?' },
  { who: 'a', text: 'Meat too , and they love a bone .' },
];

const TEMPLATE_SAY: Record<View, string> = {
  you: 'What the app shows you: tidy bubbles, two speakers.',
  model:
    'What the model receives: one line of tokens. Special markers say who is speaking and where a turn ends. ' +
    'When it writes <b>&lt;|end|&gt;</b>, it is your turn again.',
  graded:
    'In chat training only the yellow tokens are graded: the assistant’s words and end marker. ' +
    'User turns are read but not graded, so the model learns to answer, not to ask.',
};

export default defineVisuals({
  'base-vs': (host) => {
    const f = UI.fig(host, { do: 'Same question, before and after chat training', tag: 'sketch' });
    let which: Stage = 'base';
    let typing: Loop | null = null;
    const out = h('div.pad', { style: { 'min-height': '9.5em' } });

    const draw = (): void => {
      const base = which === 'base';
      const full = base ? BASE_VS.continuation : BASE_VS.answer;
      const added = base ? mark('') : h('div.bubble.a');
      set(
        out,
        h('div.pad-h', base ? 'The model continues the text' : 'The model answers'),
        base
          ? h('div.story', { style: { 'font-size': '15px' } }, BASE_VS.question + ' ', added)
          : h('div.chat', h('div.bubble.u', BASE_VS.question), added),
      );
      // the model's text arrives one token at a time, at a steady 30 ms each (the cube root undoes the tween's easing)
      const words = full.split(' ');
      typing?.stop();
      typing = UI.tween(host, words.length * 30, (t) => {
        added.textContent = words.slice(0, Math.max(1, Math.round((1 - Math.cbrt(1 - t)) * words.length))).join(' ');
      });
      f.say(which === 'base' ? BASE_VS.sayBase : BASE_VS.sayChat);
    };

    const choose = UI.seg<Stage>(
      [
        ['base', 'Pretrained only'],
        ['chat', 'After chat training'],
      ],
      which,
      (v) => {
        which = v;
        draw();
      },
      { label: 'Which model' },
    );
    f.body.appendChild(choose);
    f.side.appendChild(out);
    draw();
  },

  template: (host) => {
    const f = UI.fig(host, { do: 'Look at the same chat three ways', tag: 'sketch', cols: '1fr 1.4fr' });
    let view: View = 'you';
    const out = h('div.pad');
    // built once, so switching between the two token views recolours the same tokens in place
    const raw = h('div.raw');

    /** One turn as raw tokens: speaker marker, words, end marker. */
    const rawTurn = (t: Turn): Child[] => [
      h('span.sp.' + t.who, t.who === 'u' ? '<|user|>' : '<|assistant|>'),
      ' ',
      t.text.split(' ').map((w) => [h('span.g.' + t.who, w), ' ']),
      h('span.sp.g.' + t.who, '<|end|>'),
      ' ',
    ];
    set(raw, TURNS.map(rawTurn));

    const draw = (): void => {
      if (view === 'you') {
        set(
          out,
          h(
            'div.chat',
            TURNS.map((t) => h('div.bubble.' + t.who, t.text.replace(/ ([?.,])/g, '$1'))),
          ),
        );
      } else {
        // coming from the bubbles, the special tokens fade in around the words
        raw.classList.toggle('in', !raw.isConnected);
        raw.querySelectorAll('span').forEach((e) => {
          const user = e.classList.contains('u');
          // not `skip`: that class is the page's skip link, which is positioned off screen
          e.classList.toggle('ungraded', view === 'graded' && user);
          e.classList.toggle('cnt', view === 'graded' && !user && e.classList.contains('g'));
        });
        if (!raw.isConnected) set(out, raw);
      }
      f.say(TEMPLATE_SAY[view]);
    };

    const choose = UI.seg<View>(
      [
        ['you', 'What you see'],
        ['model', 'What the model sees'],
        ['graded', 'What is graded'],
      ],
      view,
      (v) => {
        view = v;
        draw();
      },
      { wrap: true, label: 'View' },
    );
    f.body.appendChild(choose);
    f.side.appendChild(out);
    draw();
  },
});
