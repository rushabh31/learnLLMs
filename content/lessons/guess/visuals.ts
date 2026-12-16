import { labelDepth } from '../figure-label';
import './figures.css';
/* Lesson 1, "one guess": the model guesses the next word, one word at a time.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type BarItem, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model, q, swapper } from '@/visuals/shared';

/** The link names both ends of the operation and stays visible after motion. */
function predictionLink() {
  const from = h('span');
  const to = h('strong');
  const namespace = 'http://www.w3.org/2000/svg';
  const diagram = document.createElementNS(namespace, 'svg');
  diagram.setAttribute('viewBox', '0 0 100 24');
  diagram.setAttribute('preserveAspectRatio', 'none');
  diagram.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(namespace, 'path');
  path.setAttribute('d', 'M 2 5 H 25 C 38 5 38 19 51 19 H 96 M 90 15 L 97 19 L 90 23');
  diagram.append(path);
  const el = h('div.guess-link', from, diagram, to);
  return {
    el,
    set(source: string, target: string, animate = true): void {
      labelDepth(from, [source, source, source]);
      labelDepth(to, [target, target, target]);
      if (animate) UI.trace(path);
    },
  };
}

export default defineVisuals({
  'guess-you': (host) => {
    const f = UI.fig(host, { do: 'Your turn first. Which word fits the blank?', tag: 'real', say: 'right' });
    const M = model();
    const ctx = ['the', 'cat', 'sat', 'on', 'the'];
    const p = M.next(ctx);
    const tk = h('div.guess-input');
    const link = predictionLink();
    const bx = h('div.mt2');
    const bars = UI.bars(bx, { lw: '6.6em' });
    const favourite = LM.top(p, 1)[0];
    const pick = (w: string): void => {
      set(tk, UI.toks(ctx, { blank: w }));
      const items = UI.topItems(p, 5, favourite.w, [w]).map((it) => {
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
      const chance = p[LM.id[w]];
      const points = 100 * (favourite.p - chance);
      link.set(w, pct(chance) + ' chance');
      const chanceLabel = chance > 0 && chance < 0.0001 ? '<0.01%' : (chance * 100).toFixed(2) + '%';
      labelDepth(link.el.lastElementChild!, [
        pct(chance) + ' chance',
        `${pct(chance)} · ${LM.V - items.length} omitted`,
        points === 0 ? chanceLabel + ' · tied' : `${chanceLabel} · −${points.toFixed(2)} pts`,
      ]);
      f.say({
        idea: w === favourite.w ? `You and the model picked ${w}.` : `You picked ${w}. The model favours ${favourite.w}.`,
        closer: `You: ${pct(chance)}. Favourite: ${pct(favourite.p)}. ${LM.V - items.length} other tokens are omitted.`,
        full: `${favourite.w} (${(100 * favourite.p).toFixed(2)}%) − your ${w} (${(100 * chance).toFixed(2)}%) ≈ ${points.toFixed(2)} percentage points.`,
      });
    };
    set(tk, UI.toks(ctx, { blank: '?' }));
    bx.hidden = true;
    link.set('Your choice', 'Model chance', false);
    UI.add(f.body, [tk, UI.chips<string>(['mat', 'sofa', 'roof', 'fish', 'the'], null, pick, { label: 'Pick a word' })]);
    f.side.append(link.el, bx);
  },

  'guess-swap': (host) => {
    const f = UI.fig(host, { do: 'Tap the animal or the action to change it', tag: 'real' });
    const link = predictionLink();
    f.side.append(link.el);
    const show = (w: string[], top: LM.TopItem, before?: number, changed?: readonly [string, string]): void => {
      link.set(changed ? changed[0] + ' → ' + changed[1] : 'Current prefix', top.w, !!changed);
      labelDepth(link.el.lastElementChild!, [
        top.w,
        `${top.w} · ${before === undefined ? pct(top.p) : pct(before) + ' → ' + pct(top.p)}`,
        before === undefined ? `${top.w} · ${(top.p * 100).toFixed(2)}% baseline` : `${top.w} · ${((top.p - before) * 100).toFixed(2)} pts`,
      ]);
      const change = changed ? `${changed[0]} became ${changed[1]}.` : `After ${q(w.join(' '))}.`;
      f.say({
        idea: `${change} The favourite is <b>${top.w}</b>.`,
        closer: before == null ? `${top.w} leads at ${pct(top.p)}.` : `${top.w} moved from ${pct(before)} to ${pct(top.p)}.`,
        full:
          before == null
            ? `P(${top.w} | ${w.join(' ')}) ≈ ${(top.p * 100).toFixed(2)}%.`
            : `${(top.p * 100).toFixed(2)}% − ${(before * 100).toFixed(2)}% ≈ ${((top.p - before) * 100).toFixed(2)} percentage points for ${top.w}. The weights stayed fixed.`,
      });
    };
    swapper(f.body, show, { side: f.side });
  },

  'guess-loop': (host) => {
    const f = UI.fig(host, { do: 'Let it write, one word at a time', tag: 'real', say: 'left' });
    const M = model();
    let text: string[] = ['the'];
    let fresh = -1;
    let product = 1;
    /** the roll whose candidates are on screen, before its word drops into the story */
    let rolling: { p: ArrayLike<number>; c: number } | null = null;
    let wait: Loop | null = null;
    const link = predictionLink();
    const story = h('div.story.pad');
    const bx = h('div.mt');
    const bars = UI.bars(bx, { lw: '4.6em' });
    const draw = (): void => {
      set(
        story,
        text.map((w, i) => [i ? ' ' : '', i === fresh ? h('span.nw-w', w) : w]),
        ' ',
        text.at(-1) !== '.' ? h('span.cur', { 'aria-label': 'Next prediction slot' }) : null,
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
      const previous = product;
      product *= p[c];
      link.set('Sampled ' + w, pct(p[c]) + ' chance');
      labelDepth(link.el.firstElementChild!, ['Sampled ' + w, `Roll ${text.length - 1} · ${w}`, `Factor ${p[c].toPrecision(3)}`]);
      labelDepth(link.el.lastElementChild!, [pct(p[c]) + ' chance', `Chance ${pct(p[c])}`, `Product ${product.toPrecision(3)}`]);
      terminal();
      story.classList.toggle('incomplete', text.length >= 28 && w !== '.');
      f.say({
        idea:
          w === '.'
            ? 'The full stop closes the sentence.'
            : text.length >= 28
              ? 'The sentence is incomplete at the display limit.'
              : `The new prefix is ${q(text.join(' '))}.`,
        closer: `Roll ${text.length - 1} chose ${w} at ${pct(p[c])}.${text.length >= 28 && w !== '.' ? ' The sentence is incomplete.' : ''}`,
        full: `P(${w} | previous prefix) ≈ ${p[c].toPrecision(3)}. Continuation chance ≈ ${previous.toPrecision(3)} × ${p[c].toPrecision(3)} ≈ ${product.toPrecision(3)}.`,
      });
      return w !== '.';
    };
    const full = (): boolean => {
      if (text.length < 28) return false;
      terminal();
      f.say('That is an incomplete sentence. Press <b>Start over</b> to watch a new story appear.');
      return true;
    };
    const next = (): void => {
      if (rolling || text.at(-1) === '.' || full()) return;
      const p = M.next(text);
      const c = LM.sample(p);
      bx.hidden = false;
      bars.set(UI.topItems(p, 5, LM.vocab[c], [LM.vocab[c]]));
      rolling = { p, c };
      link.set('Rolling', 'Sampled ' + LM.vocab[c]);
      draw();
      wait = UI.tween(
        host,
        400,
        () => {},
        () => void commit(p, c),
      );
    };
    const finish = (): void => {
      let more = text.at(-1) !== '.';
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
      story.classList.remove('incomplete');
      product = 1;
      fresh = -1;
      bx.hidden = true;
      link.set('Prefix', 'Next word', false);
      terminal();
      draw();
      f.say('The text so far is just ' + q('the') + '. Press <b>Next word</b>.');
    };
    const stepButton = UI.btn('Next word', next, 'go');
    const finishButton = UI.btn('Finish the sentence', finish, 'ghost sm');
    const terminal = (): void => {
      stepButton.disabled = finishButton.disabled = text.at(-1) === '.' || text.length >= 28;
    };
    f.body.appendChild(story);
    f.side.appendChild(h('div.row', stepButton, finishButton, UI.btn('Start over', reset, 'ghost sm')));
    f.side.append(link.el, bx);
    reset();
  },

  'guess-chain': (host) => {
    const f = UI.fig(host, { do: 'The chance of a whole sentence', tag: 'real', say: 'right' });
    const M = model();
    const bars = UI.bars(f.side, { lw: '9.5em' });
    const total = h('b');
    const chain = h('span');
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
      total.dataset.chance = total.textContent ?? '';
      const least = items.reduce((best, item, i) => (item.p < items[best].p ? i : best), 0);

      const inspect = (at: number): void => {
        const chance = items[at].p;
        const prior = items.slice(0, at).reduce((acc, item) => acc * item.p, 1);
        const word = LM.vocab[ids[at + 1]];
        bars.set(items.map((item, i) => ({ ...item, cls: i === at ? 'hot' : '' })));
        bars.el.children[least].classList.add('weakest');
        Array.from(bars.el.children).forEach((row, i) => row.classList.toggle('included', i <= at));
        labelDepth(total, [
          total.dataset.chance!,
          `Through ${word}: ${(prior * chance).toPrecision(3)}`,
          `${prior.toPrecision(3)} × ${chance.toPrecision(3)} ≈ ${(prior * chance).toPrecision(3)}`,
        ]);
        UI.trace(bars.el.children[at]);
        f.say({
          idea: at === least ? `${q(word)} was this sentence’s least likely step.` : `Follow the factor for ${q(word)}.`,
          closer: `The chance through ${q(word)} is ≈ ${(prior * chance).toPrecision(3)}.`,
          full: `Previous product ${prior.toPrecision(3)} × conditional chance ${chance.toPrecision(3)} ≈ ${(prior * chance).toPrecision(3)}.`,
        });
      };
      const selector = h(
        'select',
        { 'aria-label': 'Inspect a token factor' },
        items.map((_, i) => h('option', { value: i }, `${i + 1}. ${LM.vocab[ids[i + 1]]}`)),
      );
      selector.value = String(least);
      selector.addEventListener('change', () => inspect(Number(selector.value)));
      set(chain, selector);
      inspect(least);
    };
    const sents = ['the cat sat on the mat .', 'the dog ate the bone .', 'the mat sat on the cat .'];
    const options = sents.map((x): readonly [string, string] => [x, x.replace(' .', '.')]);
    UI.add(f.body, [
      UI.chips<string>(options, sents[0], show, { label: 'Pick a sentence' }),
      h('div.total.guess-total', h('span', total), chain),
    ]);
    show(sents[0]);
  },
});
