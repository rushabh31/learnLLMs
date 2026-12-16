/**
 * Visuals for the lesson "assistant": from autocomplete to assistant.
 * The first two are illustrations: this stage needs a model that already knows a lot.
 */
import { UI, h, set, type Child } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import { ALL, REPLY, WORDS, graded } from './recipe';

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

/* ---------- chat-format: one conversation, two ways to store it, two ways to feed it ---------- */

type Store = 'role' | 'from';
type Feed = 'chatml' | 'alpaca';

const CHAT = { system: 'You answer in one short sentence.', user: 'Where does the cat sit?', assistant: 'On the mat.' };

/** Field names and speaker names of the two storage layouts. */
const STORES: Record<Store, { who: string; said: string; names: [string, string, string] }> = {
  // copied from huggingface.co/docs/transformers/chat_templating, read 2026-12-16
  role: { who: 'role', said: 'content', names: ['system', 'user', 'assistant'] },
  // ShareGPT; copied from github.com/hiyouga/LLaMA-Factory/blob/main/data/README.md, read 2026-12-16
  from: { who: 'from', said: 'value', names: ['system', 'human', 'gpt'] },
};

/** The two templates, as [is it a marker?, text] pieces. Line breaks are left out. */
const FEEDS: Record<Feed, readonly (readonly [boolean, string])[]> = {
  // ChatML as Qwen2.5 uses it; copied from qwen.readthedocs.io/en/v2.5/getting_started/concepts.html, read 2026-12-16
  chatml: [
    [true, '<|im_start|>system'],
    [false, CHAT.system],
    [true, '<|im_end|>'],
    [true, '<|im_start|>user'],
    [false, CHAT.user],
    [true, '<|im_end|>'],
    [true, '<|im_start|>assistant'],
    [false, CHAT.assistant],
    [true, '<|im_end|>'],
  ],
  // the layout with an input, its opening sentences cut short at the “…”; copied from github.com/tatsu-lab/stanford_alpaca (README), read 2026-12-16
  alpaca: [
    [true, 'Below is an instruction that describes a task, … completes the request.'],
    [true, '### Instruction:'],
    [false, CHAT.system],
    [true, '### Input:'],
    [false, CHAT.user],
    [true, '### Response:'],
    [false, CHAT.assistant],
  ],
};

const stored = (k: Store): string => {
  const { who, said, names } = STORES[k];
  const texts = [CHAT.system, CHAT.user, CHAT.assistant];
  return '[\n' + names.map((n, i) => ` { "${who}": "${n}",\n   "${said}": "${texts[i]}" }`).join(',\n') + '\n]';
};

export default defineVisuals({
  'base-vs': (host) => {
    const f = UI.fig(host, { do: 'Same question, before and after chat training', tag: 'sketch' });
    let which: Stage = 'base';
    const branches = [
      h(
        'div.reply-branch',
        h('b', 'Article continues'),
        h('p', h('span.depth-closer.reply-boundary', 'New text → '), h('span.reply-first', 'What'), BASE_VS.continuation.slice(4)),
      ),
      h(
        'div.reply-branch',
        h('b', 'Assistant replies'),
        h('p', h('span.depth-closer.reply-boundary', 'New text → '), h('span.reply-first', 'Mostly'), BASE_VS.answer.slice(6)),
      ),
    ];
    const out = h('div.reply-map', h('p.bubble.u', BASE_VS.question), h('div.reply-fork', branches));

    const draw = (): void => {
      const base = which === 'base';
      branches.forEach((branch, i) => branch.classList.toggle('active', i === (base ? 0 : 1)));
      UI.trace(branches[base ? 0 : 1]);
      f.say({
        idea: base ? 'The added text asks another question.' : 'The added text answers the question.',
        closer: 'The fixed prompt ends at “eat?” The next words are “' + (base ? 'What do dogs' : 'Mostly meat') + '”.',
        full: 'Illustration. The same input prefix can be followed by article text or a reply. No probabilities were measured.',
      });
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
    const rawTurn = (t: Turn, i: number): Child[] => [
      h('span.depth-full.turn-index', String(i + 1)),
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
            TURNS.map((t, i) =>
              h(
                'div.bubble.' + t.who,
                h('small.depth-closer', t.who === 'u' ? 'User · ' : 'Assistant · '),
                h('small.depth-full', i + 1 + ' · '),
                t.text.replace(/ ([?.,])/g, '$1'),
              ),
            ),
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
      if (view === 'graded') raw.querySelectorAll('.cnt').forEach(UI.trace);
      f.say({
        idea: view === 'graded' ? 'The two assistant replies get graded.' : 'Two speakers take turns. The assistant speaks after the user.',
        closer: 'Four turns: two user turns and two assistant turns.',
        full:
          view === 'you'
            ? TEMPLATE_SAY.you
            : 'The speaker markers and user words supply context. In the graded view the assistant words and end markers receive loss.',
      });
    };

    const choose = UI.seg<View>(
      [
        ['you', 'You see'],
        ['model', 'The model sees'],
        ['graded', 'Graded'],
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

  'chat-format': (host) => {
    const f = UI.fig(host, { do: 'Switch how it is stored and how it is fed', tag: 'Real formats' });
    const disk = h('pre.disk');
    const separator = h('p.note.depth-full');
    const fed = h('div.fed');
    const views = UI.panels([
      ['Stored', h('div.pad', disk, separator)],
      ['Fed', h('div.pad', fed)],
    ]);
    const show = (k: number): void => views.querySelectorAll<HTMLButtonElement>(':scope > .seg button')[k]?.click();
    let store: Store = 'role';
    let feed: Feed = 'chatml';
    const draw = (): void => {
      const fields = STORES[store];
      separator.textContent = 'One record per turn: { … }';
      set(
        disk,
        stored(store)
          .split(/("(?:role|content|from|value|system|human|assistant|gpt|user)")/)
          .map((t, i) => (i % 2 ? h('span.format-field', t) : t)),
      );
      set(
        fed,
        FEEDS[feed].map(([marker, t]) => h(marker ? 'span.mk' : 'span.tx', t)),
      );
      f.say({
        idea: 'The three utterances stay the same.',
        closer: 'Storage uses “' + fields.who + '” to name the speaker and “' + fields.said + '” for their words.',
        full:
          feed === 'alpaca'
            ? 'Alpaca puts the final answer after “### Response:”.'
            : 'ChatML wraps each turn with &lt;|im_start|&gt; and &lt;|im_end|&gt;.',
      });
    };
    f.body.append(
      h(
        'div.stack',
        UI.seg<Store>(
          [
            ['role', 'Stored: role'],
            ['from', 'Stored: from'],
          ],
          store,
          (v) => {
            store = v;
            draw();
            show(0);
            UI.trace(disk);
          },
          { label: 'Stored as' },
        ),
        UI.seg<Feed>(
          [
            ['chatml', 'Fed: ChatML'],
            ['alpaca', 'Fed: Alpaca'],
          ],
          feed,
          (v) => {
            feed = v;
            draw();
            show(1);
            UI.trace(fed);
          },
          { label: 'Fed as' },
        ),
      ),
    );
    f.side.append(views);
    draw();
  },

  'chat-mask': (host) => {
    const f = UI.fig(host, { do: 'Tap the tokens that count as the reply', tag: 'real' });
    const M = model();
    const mask = [...REPLY];
    const per = graded(ALL).per;
    const tiles = UI.toks(WORDS, {
      sub: per.map(() => '—'),
      on: (i) => {
        mask[i] = 1 - mask[i];
        draw();
      },
    });
    const st = h('div.stat');
    const barBox = h('div');
    const calculation = h('p.note.mask-equation.depth-full');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const note = h('div.note.depth-closer');

    const draw = (): void => {
      tiles.querySelectorAll('button').forEach((e, i) => {
        e.classList.toggle('sel', !!mask[i]);
        e.setAttribute('aria-pressed', String(!!mask[i]));
        const cell = e.lastElementChild;
        const label = mask[i] ? per[i].toFixed(2) : '—';
        if (cell && cell.textContent !== label) {
          cell.textContent = label;
          UI.trace(cell);
        }
      });
      const r = graded(mask);
      const loss = r.loss == null ? 'No targets' : r.loss.toFixed(3);
      set(st, h('div', h('b', r.count), h('span', 'tokens graded')), h('div', h('b', loss), h('span', 'loss')));
      bars.set([{ t: 'slopes', p: r.moved / M.n }]);
      note.textContent = `${UI.num(r.moved)} of the ${UI.num(M.n)} numbers get a slope that is not zero`;
      const sum = mask.reduce((total, use, i) => total + use * per[i], 0);
      calculation.textContent = r.count ? sum.toFixed(3) + ' ÷ ' + r.count + ' ≈ ' + loss : '0 targets · no mean';
      f.say({
        idea: r.count
          ? 'Selected tokens get graded. Every token still supplies context.'
          : 'No targets. The model still reads the sequence.',
        closer: r.count
          ? 'Average over ' + r.count + ' selected losses. Dashed cells contribute nothing.'
          : 'Nothing is graded, so there is no loss.',
        full: r.count
          ? sum.toFixed(3) + ' ÷ ' + r.count + ' ≈ ' + loss + ' mean loss. Inputs stay fixed.'
          : 'Zero selected targets means no average and no gradient.',
      });
    };
    f.body.appendChild(tiles);
    UI.add(f.side, [st, barBox, note, calculation]);
    draw();
  },
});
