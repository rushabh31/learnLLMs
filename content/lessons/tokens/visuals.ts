/* Visuals for the lesson "tokens": words become numbers, and a dictionary is built by gluing common pairs.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import { cut as cutWord, cutText, glue, pieces as bpe, type Way } from './recipe';

/** One stage of byte-pair encoding: the text cut into pieces, and the pair that was just glued. */
interface Stage {
  /** every word of the text as a list of pieces */
  w: string[][];
  /** [left piece, right piece, how often they stood side by side]; null before the first glue step */
  pair: [string, string, number] | null;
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

  'tok-ways': (host) => {
    const f = UI.fig(host, { do: 'Cut a new word three ways', tag: 'Real maths' });
    const sentence = 'the cat sat on the mat .';
    let text = 'seabird';
    let way: Way | null = null;
    const tiles = h('div.pieces');
    const st = h('div.stat');
    const b = (x: string | number): string => '<b>' + x + '</b>';

    const draw = (): void => {
      if (!way) {
        set(tiles, h('span.none', text));
        set(st, h('div', h('b', '?'), h('span', 'tokens for this text')), h('div', h('b', '?'), h('span', 'size of the dictionary')));
        f.say(
          text === sentence
            ? 'Our sentence. How many tokens will it take? Pick a way to cut it.'
            : (text === 'seabird' ? 'Seabird' : 'Catnap') + ' is in none of our stories. How would you cut it? Pick a way.',
        );
        return;
      }
      const c = cutText(text, way);
      set(
        tiles,
        c.words.map((w, i) => [i ? h('span.gap') : null, w ? w.map((p) => h('span', p)) : h('span.none', text)]),
      );
      const missing = c.words.some((w) => !w);
      const n = c.words.reduce((a, w) => a + (w ? w.length : 0), 0);
      set(
        st,
        h('div', h('b', missing ? 'none' : n), h('span', missing ? 'it cannot be written' : 'tokens for this text')),
        h('div', h('b', c.dictionary), h('span', 'size of the dictionary')),
      );
      const d = b(c.dictionary);
      const list = c.words.map((w) => (w ?? []).join(' · ')).join(' ');
      const say: Record<string, Record<Way, string>> = {
        [sentence]: {
          letters: `By letter: a dictionary of only ${d}, but our sentence is ${b(n)} tokens. The model would need to learn spelling before it could learn anything else.`,
          pieces: `By piece: ${d} in the dictionary, and the sentence is ${b(n)} tokens. Every word in it has become one piece.`,
          words: `By word: this is how our own model cuts. ${d} in its dictionary, ${b(n)} tokens. As short as it gets.`,
        },
        seabird: {
          letters: `By letter it can be written: ${b(n)} tokens, from a dictionary of only ${d}.`,
          pieces: `By piece: ${b(n)} tokens, ${list}. A word it never saw, spelled partly from a piece it knows.`,
          words: `Seabird is not one of the ${d}. A whole-word dictionary has no way to write it. This is where our own tiny model is stuck.`,
        },
        catnap: {
          letters: `By letter: ${b(n)} tokens, ${list}. Nothing in them says cat.`,
          pieces: `By piece: ${b(n)} tokens, ${list}. The model would at least see a cat in it.`,
          words: `Catnap is not one of the ${d} either, even though cat is. To a whole-word dictionary it is nothing at all.`,
        },
      };
      f.say(say[text][way]);
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<string>(
          [
            ['seabird', 'seabird'],
            ['catnap', 'catnap'],
            [sentence, 'our sentence'],
          ],
          text,
          (v) => {
            text = v;
            draw();
          },
          { label: 'Text' },
        ),
        UI.seg<Way>(
          [
            ['letters', 'Letters'],
            ['pieces', 'Pieces'],
            ['words', 'Words'],
          ],
          way,
          (v) => {
            way = v;
            draw();
          },
          { label: 'Cut by' },
        ),
      ),
    ]);
    UI.add(f.side, [h('div.stack', h('div.pad', tiles), st, h('p.note', 'Spaces are not counted as tokens.'))]);
    draw();
  },

  'tok-merge': (host) => {
    const f = UI.fig(host, { do: 'Step through the merges on our whole library', tag: 'Real maths' });
    const run = bpe();
    const b = (x: string | number): string => '<b>' + x + '</b>';
    const st = h('div.stat');
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '6.4em' });
    const head = h('div.pad-h');

    const draw = (k: number): void => {
      const now = run.stages[k];
      const tokens = 'the cat sat on the mat .'.split(' ').reduce((n, w) => n + cutWord(w, k).length, 0);
      set(
        st,
        h('div', h('b', run.letters + k), h('span', 'dictionary')),
        h('div', h('b', tokens), h('span', 'tokens in our sentence')),
        h('div', h('b', now.whole + ' of ' + run.words), h('span', 'words that are one piece')),
      );
      const top = now.pairs.slice(0, 5);
      head.textContent = top.length ? 'Most common pairs now. The top one is glued next' : 'No pairs are left to glue';
      bars.set(
        top.map(([x, y, n], i) => ({ t: x + ' + ' + y, p: n, v: String(n), cls: i ? '' : 'hot' })),
        { max: top[0]?.[2] ?? 1 },
      );
      const last = run.stages[k - 1]?.pairs[0];
      f.say(
        !last
          ? `No glue yet. The most common pair is ${b(top[0][0] + ' + ' + top[0][1])}, ${b(top[0][2])} times.`
          : !top.length
            ? 'Every word is one piece. From here on, gluing would have to cross the spaces, and this recipe never does.'
            : `Step ${b(k)} glued ${b(last[0] + ' + ' + last[1])} (${b(last[2])} times). Dictionary ${b(run.letters + k)}. Our sentence is ${b(tokens)} tokens.`,
      );
    };

    const sl = UI.slider({ label: 'Glue steps', min: 0, max: run.stages.length - 1, value: 0, on: draw });
    f.body.appendChild(sl.el);
    UI.add(f.side, [h('div.stack', st, h('div.pad', head, barBox))]);
    draw(0);
  },
});
