/* Lesson 2, "tokens": words become numbers, and a dictionary is built by gluing common pairs.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, set } from '@/ui';
import { defineVisuals } from '@/visuals/define';

/** One stage of byte-pair encoding: the text cut into pieces, and the pair that was just glued. */
interface Stage {
  /** every word of the text as a list of pieces */
  w: string[][];
  /** [left piece, right piece, how often they stood side by side]; null before the first glue step */
  pair: [string, string, number] | null;
}

/** Glue every neighbouring `a` + `b` in a word into one piece. */
function glue(w: readonly string[], a: string, b: string): string[] {
  const o: string[] = [];
  for (let i = 0; i < w.length; i++) {
    if (w[i] === a && w[i + 1] === b) {
      o.push(a + b);
      i++;
    } else {
      o.push(w[i]);
    }
  }
  return o;
}

export default defineVisuals({
  'tok-ids': (host) => {
    const f = UI.fig(host, { do: 'Tap a word to see its number', tag: 'real' });
    const sent = ['the', 'cat', 'sat', 'on', 'the', 'mat', '.'];
    let sel = 1;
    const tk = h('div');
    const keys = h('div.keys');
    const draw = (): void => {
      set(
        tk,
        UI.toks(sent, {
          sub: sent.map((w) => LM.id[w]),
          sel,
          on: (i) => {
            sel = i;
            draw();
          },
        }),
      );
      set(
        keys,
        LM.vocab.map((w, i) => {
          const tap = (): void => {
            const k = sent.indexOf(w);
            if (k >= 0) {
              sel = k;
              draw();
            } else {
              f.say(
                '<b>' + w + '</b> is token <b>' + i + '</b>. It is not in this sentence, but it has its own fixed number all the same.',
              );
            }
          };
          return h('button.k-' + LM.kind(w) + (w === sent[sel] ? '.sug' : ''), { type: 'button', onclick: tap }, w, h('sup', i));
        }),
      );
      const w = sent[sel];
      const twice = sent.filter((x) => x === w).length > 1;
      f.say(
        '<b>' +
          (w === '.' ? 'The full stop' : w) +
          '</b> is token <b>' +
          LM.id[w] +
          '</b>. ' +
          (twice
            ? 'It appears twice in this sentence, and both times the model sees the same number.'
            : 'Wherever it appears, the model sees that number and nothing else: no letters, no sound, no picture.'),
      );
    };
    UI.add(f.body, [tk, h('div.pad.mt2', h('div.pad-h', h('span', 'The model’s whole dictionary'), h('b', LM.V + ' tokens')), keys)]);
    draw();
  },

  'tok-bpe': (host) => {
    const f = UI.fig(host, { do: 'Build a dictionary: glue the most common pair', tag: 'Real method' });
    const text = 'the cat sat on the mat . the cat ate the fish . the fat cat sat .'.split(' ');
    const base = Array.from(new Set(text.join('').split(''))).length;

    // run byte-pair encoding ahead of time, keeping every stage
    const stages: Stage[] = [{ w: text.map((x) => x.split('')), pair: null }];
    for (let n = 0; n < 14; n++) {
      const cur = stages[stages.length - 1].w;
      const cnt = new Map<string, number>();
      cur.forEach((w) => {
        for (let i = 0; i < w.length - 1; i++) {
          const key = w[i] + '\u0001' + w[i + 1];
          cnt.set(key, (cnt.get(key) || 0) + 1);
        }
      });
      // the most common pair; it must appear more than once
      let best: string | null = null;
      let bn = 1;
      for (const [key, count] of cnt) {
        if (count > bn) {
          bn = count;
          best = key;
        }
      }
      if (!best) break;
      const [a, b] = best.split('\u0001');
      stages.push({ w: cur.map((w) => glue(w, a, b)), pair: [a, b, bn] });
    }

    /** Cut a word the dictionary has never seen, using only the first k glue steps. */
    const cut = (word: string, steps: number): string[] => {
      let w = word.split('');
      for (let j = 1; j <= steps; j++) {
        const pair = stages[j].pair;
        if (pair) w = glue(w, pair[0], pair[1]);
      }
      return w;
    };

    let k = 0;
    const pieces = h('div.pieces.pad');
    const st = h('div.stat.mt');
    const nw = h('div.pad.mt');
    const glueBtn = UI.btn(
      'Glue the most common pair',
      () => {
        if (k < stages.length - 1) {
          k++;
          draw();
        }
      },
      'go',
    );
    const draw = (): void => {
      const stg = stages[k];
      const pair = stg.pair;
      const made = pair ? pair[0] + pair[1] : null;
      set(
        pieces,
        stg.w.map((w, i) => [i ? h('span.gap') : null, w.map((p) => h('span' + (p === made ? '.new' : ''), p))]),
      );
      const count = stg.w.reduce((a, w) => a + w.length, 0);
      set(
        st,
        h('div', h('b', base + k), h('span', 'pieces in the dictionary')),
        h('div', h('b', count), h('span', 'tokens to write this text')),
        h('div', h('b', k), h('span', 'glue steps so far')),
      );
      set(
        nw,
        h('div.pad-h', 'A word it has never seen: chat'),
        h(
          'div.pieces',
          { style: { 'font-size': '17px' } },
          cut('chat', k).map((p) => h('span', p)),
        ),
      );
      const last = k >= stages.length - 1;
      glueBtn.disabled = last;
      if (k === 0 || !pair) {
        f.say('Start with single letters: a tiny dictionary, but the text needs ' + count + ' tokens. Now glue.');
        return;
      }
      f.say(
        'Most common neighbours: <b>' +
          pair[0] +
          '</b> + <b>' +
          pair[1] +
          '</b>, side by side ' +
          pair[2] +
          ' times. ' +
          'They become one new piece, <b>' +
          made +
          '</b>.' +
          (last
            ? ' No pair is left that appears more than once, so we stop. Whole words have formed by themselves, ' +
              'and the unseen word can still be spelled from smaller pieces.'
            : ''),
      );
    };
    const restart = (): void => {
      k = 0;
      draw();
    };
    UI.add(f.body, [pieces, st, nw, h('div.row.mt', glueBtn, UI.btn('Start again', restart, 'ghost sm'))]);
    draw();
  },
});
