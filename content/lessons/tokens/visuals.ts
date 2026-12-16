import { labelDepth } from '../figure-label';
/* Visuals for the lesson "tokens": words become numbers, and a dictionary is built by gluing common pairs.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, setFigure as set, type Loop } from '@/ui';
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
    let sel: number | null = 1;
    let chosen = sent[1];
    const tk = h('div');
    const keys = h('div.keys', { role: 'group', 'aria-label': 'The model’s whole dictionary, ' + LM.V + ' tokens' });
    const choose = (w: string): void => {
      const k = sent.indexOf(w);
      chosen = w;
      sel = k < 0 ? null : k;
      draw();
      point();
    };
    const finder = h(
      'select',
      { 'aria-label': 'Choose a dictionary key', onchange: () => choose(finder.value) },
      LM.vocab.map((w, i) => h('option', { value: w }, `${w} · ID ${i}`)),
    );
    const dictionary = h('div.pad', keys);
    /** Point at a word's key in the dictionary and at its number. */
    const point = (): void => {
      const key = keys.querySelector('.sug');
      if (key) UI.pulse(key);
    };
    const draw = (): void => {
      set(
        tk,
        UI.toks(sent, {
          sub: sent.map((w) => LM.id[w]),
          sel,
          on: (i) => {
            sel = i;
            chosen = sent[i];
            draw();
            point();
          },
        }),
      );
      set(
        keys,
        Array.from(new Set([...sent, chosen])).map((w) => {
          const i = LM.id[w];
          return h(
            'button.k-' + LM.kind(w) + (w === chosen ? '.sug' : ''),
            {
              type: 'button',
              'aria-pressed': String(w === chosen),
              'data-focus-key': 'dictionary-' + i,
              onclick: () => choose(w),
            },
            w,
            h('sup', i),
          );
        }),
      );
      const w = chosen;
      finder.value = w;
      Array.from(tk.querySelectorAll('.tok')).forEach((token, i) => token.classList.toggle('matching', sent[i] === w));
      Array.from(tk.querySelectorAll('.tok .s')).forEach((node, i) => {
        if (sent[i] === w) labelDepth(node, [String(LM.id[w]), `#${i + 1}`, `${LM.id[w]}→${w.length < 4 ? w : '✓'}`]);
      });
      const positions = sent.flatMap((x, i) => (x === w ? [i + 1] : []));
      f.say({
        idea: `${w} points to dictionary key ${LM.id[w]}.`,
        closer: `${positions.length} matching positions share one of ${LM.V} dictionary entries.`,
        full: `Encode ${w} → ${LM.id[w]}; decode ${LM.id[w]} → ${w}. Occurrences: ${positions.length ? positions.join(', ') : 'outside this sentence'}.`,
      });
    };
    f.body.appendChild(tk);
    f.side.append(dictionary, finder);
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
        const tiles = pieces.querySelectorAll('.bpe-word > span');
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
    const back = UI.btn(
      'Undo merge',
      () => {
        if (!k) return;
        wait?.stop();
        k--;
        draw();
      },
      'ghost sm',
    );
    const draw = (): void => {
      const stg = stages[k];
      const pair = stg.pair;
      const made = pair ? pair[0] + pair[1] : null;
      set(
        pieces,
        stg.w.map((w) =>
          h(
            'span.bpe-word',
            w.map((p) => h('span' + (p === made ? '.new' : ''), p)),
          ),
        ),
      );
      const count = stg.w.reduce((a, w) => a + w.length, 0);
      set(
        st,
        h('div', h('b', base + k), h('span', 'dictionary pieces')),
        h('div', h('b', count), h('span', 'tokens in the sample')),
        h('div', h('b', k), h('span', 'merges')),
      );
      set(
        nw,
        h('div.pad-h', 'A word it has never seen: chat'),
        h(
          'div.pieces',
          cut('chat', k).map((p) => h('span', p)),
        ),
      );
      const previous = stages[Math.max(0, k - 1)].w.reduce((sum, word) => sum + word.length, 0);
      const tokens = st.children[1].firstElementChild!;
      labelDepth(tokens, [String(count), `${count} (−${previous - count})`, `${previous} − ${previous - count} = ${count}`]);
      labelDepth(st.children[0].firstElementChild!, [String(base + k), `${base + k} entries`, `${base} + ${k}`]);
      const last = k >= stages.length - 1;
      glueBtn.disabled = last;
      back.disabled = k === 0;
      if (k === 0 || !pair) {
        f.say({
          idea: 'Begin with single pieces and join the most frequent neighbours.',
          closer: `${count} tokens in this text before any merges.`,
          full: `Base inventory: ${base} distinct pieces + 0 merges = ${base} entries.`,
        });
        return;
      }
      f.say({
        idea: `${pair[0]} and ${pair[1]} joined to make ${made}.`,
        closer: `This move saved ${previous - count} tokens in the sample.`,
        full: `${previous} − ${previous - count} non-overlapping replacements = ${count} tokens. The dictionary gained one entry.`,
      });
    };
    const restart = (): void => {
      wait?.stop();
      k = 0;
      draw();
    };
    st.classList.remove('mt');
    glueBtn.classList.add('merge-pair');
    UI.add(f.body, [st, nw, h('div.row.mt', glueBtn, back, UI.btn('Start again', restart, 'ghost sm'))]);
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

    const draw = (): void => {
      if (!way) {
        const letters = text.replaceAll(' ', '').length;
        set(tiles, labelDepth(h('span.uncut'), [text, `${text} · ${letters} characters`, `${text} · uncut`]));
        set(st, h('p.note', 'Predict the cut, then choose a method.'));
        f.say({
          idea: 'Where would you split this text?',
          closer: `The uncut text has ${text.replaceAll(' ', '').length} characters excluding spaces.`,
          full: 'Choose Letters, Pieces or Words to apply the corresponding inventory.',
        });
        return;
      }
      const c = cutText(text, way);
      set(
        tiles,
        c.words.map((w, i) => [i ? h('span.gap') : null, w ? w.map((p) => h('span.cut-piece', p)) : h('span.none', text + ' · missing')]),
      );
      const missing = c.words.some((w) => !w);
      const n = c.words.reduce((a, w) => a + (w ? w.length : 0), 0);
      set(
        st,
        h('div', h('b', missing ? 'none' : n), h('span', missing ? 'it cannot be written' : 'tokens for this text')),
        h(
          'div',
          labelDepth(h('b'), [
            String(c.dictionary),
            `${c.dictionary} entries`,
            way === 'pieces'
              ? `${bpe().letters} + ${c.dictionary - bpe().letters}`
              : way === 'words'
                ? String(c.dictionary)
                : String(c.dictionary),
          ]),
          h('span', missing ? 'dictionary only' : 'dictionary'),
        ),
      );
      f.say({
        idea: missing ? 'The whole-word dictionary has no entry for this input.' : 'The marks show where each token ends.',
        closer: missing
          ? `Encoding unavailable with ${c.dictionary} entries.`
          : `${n} pieces compared with ${text.replaceAll(' ', '').length} individual characters.`,
        full: `${way === 'words' ? 'Independent word vocabulary' : 'Character inventory with this recipe'}: ${c.dictionary} entries. ${missing ? 'No valid encoding.' : 'Cuts: ' + c.words.map((w) => w?.join(' · ')).join(' / ')}`,
      });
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
    const st = h('div.stat');
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '6.4em' });
    const head = h('div.pad-h');
    const cut = h('div.pieces', { 'aria-label': 'The cut after this merge' });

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
      labelDepth(
        head,
        top.length
          ? ['Next pair at the top', `${top[0][0]} + ${top[0][1]} · ${top[0][2]} matches`, `${top[0][2]} matches · first seen wins ties`]
          : ['No pairs left', `${k} merges completed`, `${run.letters} + ${k} = ${run.letters + k} entries`],
      );
      bars.set(
        top.map(([x, y, n], i) => ({ t: x + ' + ' + y, p: n, v: String(n), cls: i ? '' : 'hot' })),
        { max: top[0]?.[2] ?? 1 },
      );
      const last = run.stages[k - 1]?.pairs[0];
      set(
        cut,
        'the cat sat on the mat .'.split(' ').map((word) =>
          h(
            'span.bpe-word',
            cutWord(word, k).map((piece) => h('span', piece)),
          ),
        ),
      );
      if (k) UI.trace(cut);
      f.say({
        idea: top.length ? `The next pair is ${top[0][0]} + ${top[0][1]}.` : 'The recipe has exhausted all within-word merges.',
        closer: `${last ? last[0] + ' + ' + last[1] + ' just joined. ' : ''}${now.whole} whole words covered. Our sentence uses ${tokens} tokens.`,
        full: `${run.letters} base pieces + ${k} merges = ${run.letters + k} inventory entries.${top.length ? ' The next pair occurs ' + top[0][2] + ' times; ties go to the first seen.' : ''}`,
      });
    };

    const sl = UI.slider({ label: 'Glue steps', min: 0, max: run.stages.length - 1, value: 0, on: draw });
    UI.add(f.body, [sl.el, cut]);
    UI.add(f.side, [h('div.stack', st, h('div.pad', head, barBox))]);
    draw(0);
  },
});
