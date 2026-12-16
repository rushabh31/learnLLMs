/* Lesson 2, "tokens": words become numbers, and a dictionary is built by gluing common pairs.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, set, type Loop } from '@/ui';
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
    const f = UI.fig(host, { do: 'Tap a word to see its number', tag: 'real', cols: '1fr 2fr' });
    const sent = ['the', 'cat', 'sat', 'on', 'the', 'mat', '.'];
    let sel = 1;
    const tk = h('div');
    const keys = h('div.keys', { role: 'group', 'aria-label': 'The model’s whole dictionary, ' + LM.V + ' tokens' });
    /** Point at a word's key in the dictionary and at its number. */
    const point = (w: string): void => {
      UI.pulse(keys.children[LM.id[w]]);
      const num = tk.querySelector('.tok.sel > .s');
      if (num && w === sent[sel]) UI.pulse(num);
    };
    const draw = (): void => {
      set(
        tk,
        UI.toks(sent, {
          sub: sent.map((w) => LM.id[w]),
          sel,
          on: (i) => {
            sel = i;
            draw();
            point(sent[i]);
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
              point(w);
            } else {
              point(w);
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
          '</b> (the dictionary has ' +
          LM.V +
          ' tokens). ' +
          (twice ? 'Both times it appears, the same number.' : 'The model sees only that: no letters, no sound, no picture.'),
      );
    };
    f.body.appendChild(tk);
    f.side.appendChild(h('div.pad', keys));
    draw();
  },

  'tok-bpe': (host) => {
    const f = UI.fig(host, { do: 'Build a dictionary: glue the most common pair', tag: 'Real method', say: 'right' });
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
    /** running while the winning pair is lit up, before it merges */
    let wait: Loop | null = null;
    const pieces = h('div.pieces.pad');
    const st = h('div.stat.mt');
    const nw = h('div.pad.mt');
    const glueBtn = UI.btn(
      'Glue the most common pair',
      () => {
        const pair = stages[k + 1]?.pair;
        if (wait?.on || !pair) return;
        // light up every place the pair stands, found the same way glue() finds it
        const tiles = pieces.querySelectorAll('span:not(.gap)');
        tiles.forEach((e) => e.classList.remove('new'));
        let n = 0;
        for (const w of stages[k].w) {
          for (let i = 0; i < w.length; i++) {
            if (w[i] === pair[0] && w[i + 1] === pair[1]) {
              tiles[n + i].classList.add('new');
              tiles[n + i + 1].classList.add('new');
              i++;
            }
          }
          n += w.length;
        }
        wait = UI.tween(
          host,
          300,
          () => {},
          () => {
            k++;
            draw();
          },
        );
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
            ? ' No pair now appears more than once, so we stop. Whole words have formed, and the unseen word can still be spelled from pieces.'
            : ''),
      );
    };
    const restart = (): void => {
      wait?.stop();
      k = 0;
      draw();
    };
    st.classList.remove('mt');
    UI.add(f.body, [st, nw, h('div.row.mt', glueBtn, UI.btn('Start again', restart, 'ghost sm'))]);
    f.side.appendChild(pieces);
    draw();
  },
});
