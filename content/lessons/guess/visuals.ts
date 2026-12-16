/* Lesson 1, "one guess": the model guesses the next word, one word at a time.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type BarItem } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model, q, swapper } from '@/visuals/shared';

export default defineVisuals({
  'guess-you': (host) => {
    const f = UI.fig(host, { do: 'Your turn first. Which word fits the blank?', tag: 'real' });
    const M = model();
    const ctx = ['the', 'cat', 'sat', 'on', 'the'];
    const p = M.next(ctx);
    const tk = h('div');
    const bx = h('div.mt2');
    const bars = UI.bars(bx, { lw: '5.2em' });
    const notes: Record<string, string> = {
      mat: 'You and the model agree. It gives <b>mat 49%</b>: its favourite, but far from certain.',
      sofa: 'A fair guess. The model gives <b>sofa 21%</b>. Its favourite is mat, at 49%.',
      roof: 'The model gives <b>roof</b> less than 1%. In the stories it read, roofs are for birds.',
      fish: 'Less than 1%. A cat might eat a fish, but nothing in its stories sits on one.',
      the: 'Less than 1%. ' + q('the the') + ' never shows up in its stories, so it learned that too.',
    };
    const pick = (w: string): void => {
      set(tk, UI.toks(ctx, { blank: w }));
      const items = UI.topItems(p, 6, 'mat', [w]).map((it) => {
        if (it.t !== w) return it;
        return { ...it, cls: ((it.cls ?? '') + ' you').trim() };
      });
      bx.hidden = false;
      bars.set(items);
      f.say(
        notes[w] +
          ' Notice what came back: not one answer, but a chance for every one of the 43 words it knows. Together they always add up to 100%.',
      );
    };
    set(tk, UI.toks(ctx, { blank: '?' }));
    bx.hidden = true;
    UI.add(f.body, [tk, h('div.mt', UI.chips<string>(['mat', 'sofa', 'roof', 'fish', 'the'], null, pick, { label: 'Pick a word' })), bx]);
  },

  'guess-swap': (host) => {
    const f = UI.fig(host, { do: 'Tap the animal or the action to change it', tag: 'real' });
    swapper(f.body, (w, top) => {
      f.say(
        'After ' +
          q(w.join(' ')) +
          ' its favourite is <b>' +
          top.w +
          '</b> (' +
          pct(top.p) +
          '). ' +
          'Nothing inside the model changed. Only the text did, and the guess followed.',
      );
    });
  },

  'guess-loop': (host) => {
    const f = UI.fig(host, { do: 'Let it write, one word at a time', tag: 'real' });
    const M = model();
    let text: string[] = ['the'];
    let fresh = -1;
    const story = h('div.story.pad');
    const bx = h('div.mt');
    const bars = UI.bars(bx, { lw: '4.6em' });
    const draw = (): void => {
      set(
        story,
        text.map((w, i) => [i ? ' ' : '', i === fresh ? h('span.nw-w', w) : w]),
        ' ',
        h('span.cur'),
      );
    };
    /** Add one word. Returns false when the sentence is finished or the story is long enough. */
    const step = (): boolean => {
      if (text.length >= 28) {
        f.say('That is plenty. Press <b>Start over</b> to watch a new story appear.');
        return false;
      }
      const p = M.next(text);
      const c = LM.sample(p);
      const w = LM.vocab[c];
      bx.hidden = false;
      bars.set(UI.topItems(p, 5, w, [w]));
      text.push(w);
      fresh = text.length - 1;
      draw();
      f.say(
        w === '.'
          ? 'It chose the full stop, with ' +
              pct(p[c]) +
              ' chance: the sentence is finished. ' +
              'Every word was one guess, made by looking at the words before it.'
          : 'From these options it rolled <b>' +
              w +
              '</b> (' +
              pct(p[c]) +
              ' chance). ' +
              'That word now joins the text, and the model reads all of it again for the next guess.',
      );
      return w !== '.';
    };
    const finish = (): void => {
      let n = 0;
      while (step() && n++ < 12) {
        // keep going until the full stop (or 13 words at most)
      }
    };
    const reset = (): void => {
      text = ['the'];
      fresh = -1;
      bx.hidden = true;
      draw();
      f.say('The text so far is just ' + q('the') + '. Press <b>Next word</b>.');
    };
    UI.add(f.body, [
      story,
      h(
        'div.row.mt',
        UI.btn('Next word', step, 'go'),
        UI.btn('Finish the sentence', finish, 'ghost sm'),
        UI.btn('Start over', reset, 'ghost sm'),
      ),
      bx,
    ]);
    reset();
  },

  'guess-chain': (host) => {
    const f = UI.fig(host, { do: 'The chance of a whole sentence', tag: 'real' });
    const M = model();
    const bx = h('div.mt');
    const bars = UI.bars(bx, { lw: '9.5em' });
    const total = h('div.big');
    const show = (sent: string): void => {
      const ids = LM.seq(sent);
      const fw = M.forward(ids.slice(0, -1));
      let prod = 1;
      const items: BarItem[] = [];
      for (let t = 0; t < fw.T; t++) {
        const pr = fw.probs[t][ids[t + 1]];
        prod *= pr;
        items.push({
          t: (t > 1 ? '… ' : '') + (t ? LM.vocab[ids[t]] + ' → ' : 'start → ') + LM.vocab[ids[t + 1]],
          p: pr,
          cls: pr < 0.05 ? 'c-bad' : '',
        });
      }
      bars.set(items);
      total.textContent = prod >= 0.001 ? (prod * 100).toFixed(1) + '%' : 'about 1 in ' + UI.big(1 / prod);
      f.say(
        prod >= 0.001
          ? 'Multiply the chances of each step and you get the chance of the whole sentence. A sentence like the ones it has read scores well.'
          : 'One very unlikely step is enough to sink the whole sentence. ' +
              'The model has, in effect, an opinion on every sentence you could write with its words.',
      );
    };
    const sents = ['the cat sat on the mat .', 'the dog ate the bone .', 'the mat sat on the cat .'];
    const options = sents.map((x): readonly [string, string] => [x, x.replace(' .', '.')]);
    UI.add(f.body, [
      UI.chips<string>(options, sents[0], show, { label: 'Pick a sentence' }),
      bx,
      h('div.pad.mt', h('div.pad-h', 'Chance of the whole sentence'), total),
    ]);
    show(sents[0]);
  },
});
