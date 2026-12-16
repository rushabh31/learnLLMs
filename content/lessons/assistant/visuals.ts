/**
 * Visuals for the lesson "assistant": from autocomplete to assistant.
 * Both are illustrations: this stage needs a model that already knows a lot.
 */
import { UI, h, set, type Child } from '@/ui';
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
    'What the model receives: one line of tokens. The dark tokens are special markers that say who is speaking and where a turn ends. ' +
    'When the model writes <b>&lt;|end|&gt;</b>, the app stops it and hands the turn back to you.',
  graded:
    'During chat training only the yellow tokens are graded: the assistant’s words and its end marker. ' +
    'The faded user turns are read but not graded, so the model learns to answer, not to ask.',
};

export default defineVisuals({
  'base-vs': (host) => {
    const f = UI.fig(host, { do: 'Same question, before and after chat training', tag: 'sketch' });
    let which: Stage = 'base';
    const out = h('div.pad.mt', { style: { 'min-height': '9.5em' } });

    const draw = (): void => {
      if (which === 'base') {
        set(
          out,
          h('div.pad-h', 'The model continues the text'),
          h('div.story', { style: { 'font-size': '15px' } }, BASE_VS.question + ' ', mark(BASE_VS.continuation)),
        );
      } else {
        set(
          out,
          h('div.pad-h', 'The model answers'),
          h('div.chat', h('div.bubble.u', BASE_VS.question), h('div.bubble.a', BASE_VS.answer)),
        );
      }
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
    UI.add(f.body, [choose, out]);
    draw();
  },

  template: (host) => {
    const f = UI.fig(host, { do: 'Look at the same chat three ways', tag: 'sketch' });
    let view: View = 'you';
    const out = h('div.pad.mt');

    /** One turn as raw tokens: speaker marker, words, end marker. */
    const rawTurn = (t: Turn): Child[] => {
      const skip = view === 'graded' && t.who === 'u';
      const cls = skip ? '.skip' : view === 'graded' ? '.cnt' : '';
      const endCls = skip ? '.sp.skip' : view === 'graded' ? '.cnt' : '.sp';
      return [
        h('span.sp' + (skip ? '.skip' : ''), t.who === 'u' ? '<|user|>' : '<|assistant|>'),
        ' ',
        t.text.split(' ').map((w) => [h('span' + cls, w), ' ']),
        h('span' + endCls, '<|end|>'),
        ' ',
      ];
    };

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
        set(out, h('div.raw', TURNS.map(rawTurn)));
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
    UI.add(f.body, [choose, out]);
    draw();
  },
});
