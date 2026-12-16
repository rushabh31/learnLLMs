import { labelDepth, measureDepth } from '../figure-label';
import './figures.css';
/**
 * Visuals for the lesson "pretrain" (pretraining): pairs, lab, counts.
 * The training here is real: the same gradient descent that trains large models, on a 3,643-number transformer.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop, type Chart, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { SUBJ, model, q } from '@/visuals/shared';

/** The running sentence up to the blank. */
const CTX = ['the', 'cat', 'sat', 'on', 'the'];

/** Token numbers -> a readable sentence, with the full stop attached to the last word. */
const sentence = (ids: readonly number[]): string =>
  ids
    .map((c) => LM.vocab[c])
    .join(' ')
    .replace(/ \.$/, '.');

type Subject = (typeof SUBJ)[number];

/** Axis captions on lines of their own: the kit's `xl` runs into the last tick, and its `yl` into a curve that reaches the top. */
const captions = (ch: Chart, x: string, y: string): void => {
  // 10px wider, for the half of the last tick label that the kit lets hang over the edge
  ch.el.setAttribute('viewBox', `0 -14 ${ch.W + 10} ${ch.H + 28}`);
  ch.el.append(s('text', { x: ch.W - 10, y: ch.H + 10, 'text-anchor': 'end' }, x), s('text', { x: 4, y: -3 }, y));
};

export default defineVisuals({
  /* Every position of a sentence is a free exercise: hide the rest, predict the next word. */
  pairs: (host) => {
    const f = UI.fig(host, { do: 'Hide the next token and use it as the target', tag: 'real' });
    const lib = LM.library();
    let si = lib.indexOf('the cat sat on the mat .');
    let k = 0;
    if (si < 0) si = 0;
    const tk = h('div');
    const st = h('div.stat.mt');
    let shown = -1;
    const exercises = lib.reduce((n, line) => n + line.split(' ').length, 0);

    const draw = (): void => {
      const w = lib[si].split(' ');
      // the tiles are kept between exercises, so the answer can un-fade instead of being redrawn
      if (shown !== si) set(tk, UI.toks(w));
      tk.querySelectorAll('.tok').forEach((e, i) => {
        e.classList.toggle('dim', i > k);
        e.classList.toggle('lit', i === k);
        e.classList.toggle('withheld', i === k);
        const tile = e.firstElementChild;
        if (i === k && shown === si && tile) UI.trace(tile);
      });
      const target = tk.querySelector('.tok.withheld') as HTMLElement;
      measureDepth(tk, [
        `Target: ${w[k]}`,
        k ? `${k} visible tokens → ${w[k]}` : `Start token → ${w[k]}`,
        `${w[k]} · pretrained ${pct(model().next(w.slice(0, k))[LM.id[w[k]]])}`,
      ]);
      if (target) target.style.borderInlineStartColor = 'var(--deep)';
      shown = si;
      set(
        st,
        h('div', h('b', k + 1 + ' of ' + w.length), h('span', 'exercises in this sentence')),
        h('div', h('b', lib.length), h('span', 'sentences in our library')),
        h('div', h('b', UI.num(exercises)), h('span', 'exercises in total')),
      );
      f.say({
        idea: `The next token, ${q(w[k])}, is the withheld answer.`,
        closer: `Exercise ${k + 1} of ${w.length}. The model sees ${k} earlier text tokens.`,
        full: `The shipped model gives ${q(w[k])} ≈ ${(100 * model().next(w.slice(0, k))[LM.id[w[k]]]).toFixed(2)}% after this prefix.`,
      });
    };

    const next = (): void => {
      k = (k + 1) % lib[si].split(' ').length;
      draw();
    };
    const another = (): void => {
      si = Math.floor(Math.random() * lib.length);
      k = 0;
      draw();
    };

    f.body.appendChild(tk);
    UI.add(f.side, [h('div.row', UI.btn('Next exercise', next, 'go'), UI.btn('Another sentence', another, 'ghost sm')), st]);
    draw();
  },

  /* The training lab: pretrain the transformer from random numbers, live. */
  lab: (host) => {
    const f = UI.fig(host, { do: 'Train a transformer from scratch', tag: 'real' });
    const lib = LM.library();
    const TOTAL = 700;
    let m: LM.Model;
    let tr: LM.Trainer;
    let hist: number[];
    let ema: number;
    /** how far the story has got: it only moves forward, so the message cannot flip back at a threshold */
    let phase = 0;
    let loop: Loop | null = null;
    let seed = 11;

    /** The learning-rate schedule: big steps first, smaller ones to settle. */
    const lrAt = (n: number): number => (n < 250 ? 0.02 : n < 450 ? 0.008 : n < 600 ? 0.003 : 0.001);

    const ch = UI.chart({
      w: 320,
      h: 120,
      x: [0, TOTAL],
      y: [0, 5],
      yt: [0, 1, 2, 3, 4, 5],
      xt: [0, 350, 700],
      yl: 'loss',
      label: 'Loss while training',
    });
    const progress = h('progress', { max: TOTAL, value: 0, 'aria-label': 'Training progress' });
    const st = h('div.stat');
    const tk = h('div');
    const bx = h('div');
    const bars = UI.bars(bx, { lw: '4.2em' });
    const story = h('div.story', { style: { 'font-size': '15px', 'min-height': '1.8em' } });
    const go = UI.btn('Start training', () => (loop && loop.on ? pause() : run()), 'go');
    const pad = (title: string, el: Node): HTMLElement => h('div.pad', h('div.pad-h', title), el);
    const status = h('div', { role: 'status', class: 'sr lab-status', 'data-clip-ok': true });
    f.el.querySelector('.fig-say')?.removeAttribute('aria-live');
    const views = UI.panels([
      ['Loss', pad('Loss while training', ch.el)],
      ['Looks', pad('Where the last ‘the’ looks', tk)],
      ['Guess', pad('Its guess', bx)],
      ['Writes', pad('It writes', story)],
    ]);
    const tabs = Array.from(views.querySelectorAll<HTMLButtonElement>(':scope > .seg button'));
    tabs.forEach((b) => b.addEventListener('click', () => b.classList.remove('news')));
    const found = new Set<number>();
    /** A new discovery: flash the sentence and put a dot on the tab that shows it. */
    const discover = (tab: number, key: number): void => {
      if (found.has(key)) return;
      found.add(key);
      const say = f.el.querySelector('.fig-say');
      if (say) UI.pulse(say);
      status.textContent = `Training update ${tr.steps}. See ${tabs[tab].textContent}.`;
      if (!tabs[tab].classList.contains('on')) tabs[tab].classList.add('news');
    };

    const draw = (sample = true): void => {
      const fw = m.forward(LM.context(CTX));
      // the row of the blank, and whichever head looks harder at the animal
      const r = fw.T - 1;
      const hd = fw.att[1][r][2] > fw.att[0][r][2] ? 1 : 0;
      const a = fw.att[hd][r][2];
      const p = fw.probs[r];
      const pm = p[LM.id.mat];
      const ws = ['start'].concat(CTX);
      set(
        tk,
        h('p.note', 'Head ' + (hd + 1)),
        UI.toks(ws, {
          attn: Array.from(fw.att[hd][r]),
          sub: ws.map((_, i) => pct(fw.att[hd][r][i])),
          blank: '?',
          blankSub: '',
        }),
      );
      bars.set(UI.topItems(p, 5, tr.steps > 0 ? 'mat' : null, ['mat']));
      if (sample) story.textContent = sentence(m.write([], 8, { stop: true, temp: 0.8 }));
      set(
        st,
        h('div', h('b', tr.steps), h('span', 'nudges')),
        h('div', h('b', UI.num(tr.steps * 24)), h('span', 'sentence draws')),
        h('div', h('b', (tr.steps ? ema : hist[0]).toFixed(2)), h('span', tr.steps ? 'batch loss, smoothed' : 'initial sample loss')),
      );
      ch.clear();
      if (hist.length > 1) {
        ch.line(hist.map((v, i): Pt => [i * 5, v]));
      }
      const n = tr.steps;
      progress.value = n;
      if (hist.length > 1) ch.dot((hist.length - 1) * 5, hist.at(-1)!, 4);
      labelDepth(st.children[0].lastElementChild!, ['nudges', `mat · ${pct(pm)}`, `rate · ${lrAt(n)}`]);
      ch.dot(0, hist[0], 4);
      const startThe = m.next([])[LM.id.the];
      phase = n === 0 ? 0 : Math.max(phase, n >= TOTAL ? 5 : a > 0.5 ? 4 : ema < 1.15 ? 3 : startThe > 0.8 ? 2 : 1);
      if (phase === 5) discover(2, 3);
      else if (phase === 4) discover(1, 2);
      else if (phase === 3) discover(3, 1);
      else if (phase === 2) discover(0, 0);
      f.say({
        idea:
          n === 0
            ? 'Start from random weights.'
            : n === TOTAL
              ? 'Training has reached its final update.'
              : `The model has completed ${n} updates.`,
        closer: `${UI.num(n * 24)} sentence draws so far. Current chance of mat: ${pct(pm)}.`,
        full: `${n} updates × 24 draws per update = ${UI.num(n * 24)} sentence draws, including repeats.`,
      });
    };

    const pause = (): void => {
      if (loop) loop.stop();
      draw(false);
      status.textContent = `Paused at update ${tr.steps}.`;
      go.textContent = tr.steps >= TOTAL ? 'Trained' : 'Continue';
    };

    const run = (): void => {
      if (tr.steps >= TOTAL) return;
      status.textContent = 'Training started.';
      go.textContent = 'Pause';
      let frame = 0;
      loop = UI.loop(host, () => {
        // a few nudges per frame, within a time budget, so the page stays smooth
        const t0 = Date.now();
        let did = 0;
        while (tr.steps < TOTAL && did < 3 && Date.now() - t0 < 14) {
          if (tr.opt) tr.opt.lr = lrAt(tr.steps);
          const L = tr.step();
          ema = tr.steps === 1 ? L : 0.9 * ema + 0.1 * L;
          if (tr.steps % 5 === 0) hist.push(ema);
          did++;
        }
        if (frame++ % 3 === 0 || tr.steps >= TOTAL) draw();
        if (tr.steps >= TOTAL) {
          status.textContent = 'Training complete.';
          go.textContent = 'Trained';
          go.disabled = true;
          return false;
        }
        return true;
      });
      loop.stopped = () => {
        go.textContent = 'Continue';
      };
    };

    const reset = (): void => {
      if (loop) loop.stop();
      // a new seed each time, so every run takes a slightly different road
      seed = ((seed * 7) % 1009) + 3;
      m = new LM.Model(seed);
      tr = new LM.Trainer(m, lib, { batch: 24, lr: 0.02, wd: 0.1, seed });
      hist = [m.loss(lib.slice(0, 60))];
      ema = hist[0];
      phase = 0;
      status.textContent = '';
      go.disabled = false;
      go.textContent = 'Start training';
      found.clear();
      tabs.forEach((b) => b.classList.remove('news'));
      draw();
    };

    UI.add(f.body, [h('div.stack', h('div.row', go, UI.btn('Start again', reset, 'ghost sm')), progress, st, status)]);
    f.side.appendChild(views);
    reset();
  },

  /* The trained model's chances next to the plain counts in the library. */
  counts: (host) => {
    const f = UI.fig(host, { do: 'The model next to the library it read', tag: 'real' });
    const M = model();
    let sub: Subject = 'cat';
    const tk = h('div.mt');
    const bars = UI.bars(f.side, { lw: '4.2em', max: 1 });

    const draw = (): void => {
      const pl = LM.places[sub];
      const ctx = ['the', sub, 'sat', 'on', 'the'];
      const p = M.next(ctx);
      const names = Object.keys(pl).sort((a, b) => pl[b] - pl[a]);
      set(tk, UI.toks(ctx, { blank: '?' }));
      bars.set(
        names.map((w, i) => ({
          t: w,
          p: p[LM.id[w]],
          mark: pl[w] / 10,
          cls: i === 0 ? 'hot' : '',
        })),
      );
      const best = names[0];
      measureDepth(f.side, [
        'Bar: trained · tick: library',
        `${best}: ${pl[best]} of 10 in library`,
        `${best} · model − library ≈ ${((p[LM.id[best]] - pl[best] / 10) * 100).toFixed(2)} pts`,
      ]);
      f.say({
        idea: `For ${sub}, compare the shipped model’s bar with the library tick.`,
        closer: `${names[0]} appears in ${pl[names[0]]} of 10 stories. The model gives it ${pct(p[LM.id[names[0]]])}.`,
        full: `${names[0]}: model ${(100 * p[LM.id[names[0]]]).toFixed(2)}% − library ${pl[names[0]] * 10}% ≈ ${((p[LM.id[names[0]]] - pl[names[0]] / 10) * 100).toFixed(2)} percentage points.`,
      });
    };

    const pick = UI.chips<Subject>(
      SUBJ,
      sub,
      (v) => {
        sub = v;
        draw();
      },
      { label: 'Animal' },
    );

    UI.add(f.body, [pick, tk]);
    draw();
  },

  /* The loss at one spot of the library, against the chance given to mat: it bottoms out at the library's own odds. */
  'loss-floor': (host) => {
    const f = UI.fig(host, { do: 'Slide the chance the model gives to mat', tag: 'Real maths' });
    const P = MX.placeOdds('cat');
    const floor = MX.entropy(P);
    const at = (q: number): number => MX.crossEntropy(P, MX.withChance(P, LM.id.mat, q));
    const ch = UI.chart({
      w: 340,
      h: 128,
      x: [0, 1],
      y: [1.2, 2.4],
      xt: [0, 0.5, 1],
      xf: (v) => Math.round(v * 100) + '%',
      yt: [1.2, 1.6, 2, 2.4],
      label: 'The loss at this spot, by the chance given to mat',
    });
    captions(ch, 'chance for mat', 'loss');
    ch.line(Array.from({ length: 91 }, (_, i): Pt => [(i + 5) / 100, at((i + 5) / 100)]));
    ch.line(
      [
        [0, floor],
        [1, floor],
      ],
      'ln2',
    );
    const optimum = s('line', { class: 'ax', x1: ch.sx(0.5), x2: ch.sx(0.5), y1: 10, y2: ch.sy(1.2), 'stroke-dasharray': '3 4' });
    const excess = s('line', { stroke: 'var(--deep)', 'stroke-width': 2 });
    ch.g.append(optimum, excess);
    const dot = ch.dot(0.49, at(0.49));
    const st = h('div.stat');
    let drawn = 0.49;
    let glide: Loop | null = null;

    const draw = (v: number): void => {
      const to = v / 100;
      const from = drawn;
      glide?.stop();
      glide = UI.tween(host, 300, (t) => {
        drawn = from + (to - from) * t;
        dot.setAttribute('cx', String(ch.sx(drawn)));
        dot.setAttribute('cy', String(ch.sy(at(drawn))));
        excess.setAttribute('x1', String(ch.sx(drawn)));
        excess.setAttribute('x2', String(ch.sx(drawn)));
        excess.setAttribute('y1', String(ch.sy(floor)));
        excess.setAttribute('y2', String(ch.sy(at(drawn))));
      });
      const loss = at(to);
      // never below 0: at the floor itself, rounding can leave a negative zero
      const gap = v === 50 ? '0' : loss - floor < 0.01 ? '<0.01' : (loss - floor).toFixed(2);
      set(
        st,
        h(
          'div',
          labelDepth(h('b'), [loss.toFixed(2), loss.toFixed(3), loss.toFixed(5)]),
          labelDepth(h('span'), ['loss at this spot', 'loss in nats', 'cross-entropy']),
        ),
        h(
          'div',
          labelDepth(h('b'), [floor.toFixed(2), floor.toFixed(3), floor.toFixed(5)]),
          labelDepth(h('span'), ['library floor', 'floor in nats', 'library entropy']),
        ),
        h('div', h('b', gap), h('span', 'excess loss')),
      );
      f.say({
        idea:
          v === 50
            ? 'Mat matches the library’s share at the loss floor.'
            : v < 50
              ? 'Mat gets too little of the share.'
              : 'Mat gets too much of the share.',
        closer: `Excess loss: ${v === 50 ? '0' : loss - floor < 0.01 ? 'less than 0.01' : gap} nats.`,
        full: `Cross-entropy ${loss.toFixed(5)} − entropy ${floor.toFixed(5)} ≈ ${Math.max(0, loss - floor).toFixed(5)} nats (KL divergence).`,
      });
    };

    const sl = UI.slider({
      label: 'Chance given to mat',
      min: 5,
      max: 95,
      step: 1,
      value: 49,
      fmt: (v) => v + '%',
      lo: 'too modest',
      hi: 'too sure',
      on: draw,
    });
    UI.add(f.body, [h('div.stack', sl.el, st)]);
    f.side.appendChild(h('div.pad', ch.el));
    draw(49);
  },
});
