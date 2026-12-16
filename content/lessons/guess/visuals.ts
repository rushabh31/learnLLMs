/* Lesson 1, "one guess": the model guesses the next word, one word at a time.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type BarItem, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model, q, swapper } from '@/visuals/shared';

export default defineVisuals({
  'guess-you': (host) => {
    const f = UI.fig(host, { do: 'Your turn first. Which word fits the blank?', tag: 'real', say: 'right' });
    const M = model();
    const ctx = ['the', 'cat', 'sat', 'on', 'the'];
    const p = M.next(ctx);
    const tk = h('div');
    const bx = h('div.mt2');
    const bars = UI.bars(bx, { lw: '6.6em' });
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
      if (bx.hidden) {
        // the reveal: rows start at zero, so the model's answer grows in
        bx.hidden = false;
        bars.set(items.map((it) => ({ ...it, p: 0 })));
        void bx.offsetWidth;
      }
      bars.set(items);
      f.say(
        notes[w] +
          ' Notice what came back: not one answer, but a chance for every one of the ' +
          LM.V +
          ' words it knows. Together they always add up to 100%.',
      );
    };
    set(tk, UI.toks(ctx, { blank: '?' }));
    bx.hidden = true;
    UI.add(f.body, [tk, bx]);
    f.side.appendChild(UI.chips<string>(['mat', 'sofa', 'roof', 'fish', 'the'], null, pick, { label: 'Pick a word' }));
  },

  'guess-swap': (host) => {
    const f = UI.fig(host, { do: 'Tap the animal or the action to change it', tag: 'real' });
    const show = (w: string[], top: LM.TopItem): void => {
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
    };
    swapper(f.body, show, { side: f.side });
  },

  'guess-loop': (host) => {
    const f = UI.fig(host, { do: 'Let it write, one word at a time', tag: 'real', say: 'left' });
    const M = model();
    let text: string[] = ['the'];
    let fresh = -1;
    /** the roll whose candidates are on screen, before its word drops into the story */
    let rolling: { p: ArrayLike<number>; c: number } | null = null;
    let wait: Loop | null = null;
    const story = h('div.story.pad');
    const bx = h('div.mt');
    const bars = UI.bars(bx, { lw: '4.6em' });
    const draw = (): void => {
      set(
        story,
        text.map((w, i) => [i ? ' ' : '', i === fresh ? h('span.nw-w', w) : w]),
        ' ',
        rolling ? LM.top(rolling.p, 3).map((x) => [h('span.cand', x.w), ' ']) : h('span.cur'),
      );
    };
    /** Add the rolled word. Returns false when the sentence is finished. */
    const commit = (p: ArrayLike<number>, c: number): boolean => {
      rolling = null;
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
    const full = (): boolean => {
      if (text.length < 28) return false;
      f.say('That is plenty. Press <b>Start over</b> to watch a new story appear.');
      return true;
    };
    const next = (): void => {
      if (rolling || full()) return;
      const p = M.next(text);
      const c = LM.sample(p);
      bx.hidden = false;
      bars.set(UI.topItems(p, 5));
      rolling = { p, c };
      draw();
      wait = UI.tween(
        host,
        400,
        () => {},
        () => void commit(p, c),
      );
    };
    const finish = (): void => {
      let more = true;
      if (rolling) {
        wait?.stop();
        more = commit(rolling.p, rolling.c);
      }
      for (let n = 0; more && n < 13 && !full(); n++) {
        // keep going until the full stop (or 13 words at most)
        const p = M.next(text);
        more = commit(p, LM.sample(p));
      }
    };
    const reset = (): void => {
      wait?.stop();
      rolling = null;
      text = ['the'];
      fresh = -1;
      bx.hidden = true;
      draw();
      f.say('The text so far is just ' + q('the') + '. Press <b>Next word</b>.');
    };
    f.body.appendChild(story);
    f.side.appendChild(
      h(
        'div.row',
        UI.btn('Next word', next, 'go'),
        UI.btn('Finish the sentence', finish, 'ghost sm'),
        UI.btn('Start over', reset, 'ghost sm'),
      ),
    );
    f.side.appendChild(bx);
    reset();
  },

  'guess-chain': (host) => {
    const f = UI.fig(host, { do: 'The chance of a whole sentence', tag: 'real', say: 'right' });
    const M = model();
    const bars = UI.bars(f.side, { lw: '9.5em' });
    const total = h('b');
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
      h('div.pad.total.mt', h('span', 'Chance of the whole sentence'), total),
    ]);
    show(sents[0]);
  },
});
