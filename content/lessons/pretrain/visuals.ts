/**
 * Visuals for the lesson "pretrain" (pretraining): pairs, lab, counts.
 * The training here is real: the same gradient descent that trains large models, on a 3,643-number transformer.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type Loop, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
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

export default defineVisuals({
  /* Every position of a sentence is a free exercise: hide the rest, predict the next word. */
  pairs: (host) => {
    const f = UI.fig(host, { do: 'One sentence, seven free exercises', tag: 'real' });
    const lib = LM.library();
    let si = lib.indexOf('the cat sat on the mat .');
    let k = 0;
    if (si < 0) si = 0;
    const tk = h('div');
    const st = h('div.stat.mt2');

    const draw = (): void => {
      const w = lib[si].split(' ');
      set(
        tk,
        UI.toks(w, {
          dimFrom: k + 1,
          attn: w.map((_, i) => (i === k ? 1 : null)),
        }),
      );
      set(
        st,
        h('div', h('b', k + 1 + ' of ' + w.length), h('span', 'exercises in this sentence')),
        h('div', h('b', lib.length), h('span', 'sentences in our library')),
        h('div', h('b', '2,287'), h('span', 'exercises in total')),
      );
      f.say(
        'Exercise ' +
          (k + 1) +
          ': ' +
          (k ? 'after ' + q(w.slice(0, k).join(' ')) : 'at the very start') +
          ', the right answer is <b>' +
          (w[k] === '.' ? 'the full stop' : w[k]) +
          '</b>. ' +
          'The faded words are hidden from the model. No person had to prepare this: the text supplies the answer.',
      );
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

    UI.add(f.body, [tk, h('div.row.mt2', UI.btn('Next exercise', next, 'go'), UI.btn('Another sentence', another, 'ghost sm')), st]);
    draw();
  },

  /* The training lab: pretrain the transformer from random numbers, live. */
  lab: (host) => {
    const f = UI.fig(host, { do: 'Train a transformer from scratch', tag: 'real', wide: true });
    const lib = LM.library();
    const TOTAL = 700;
    let m: LM.Model;
    let tr: LM.Trainer;
    let hist: number[];
    let ema: number;
    let loop: Loop | null = null;
    let seed = 11;

    /** The learning-rate schedule: big steps first, smaller ones to settle. */
    const lrAt = (n: number): number => (n < 250 ? 0.02 : n < 450 ? 0.008 : n < 600 ? 0.003 : 0.001);

    const ch = UI.chart({
      w: 340,
      h: 150,
      x: [0, TOTAL],
      y: [0, 4],
      yt: [0, 1, 2, 3, 4],
      xt: [0, 350, 700],
      yl: 'loss',
      label: 'Loss while training',
    });
    const st = h('div.stat');
    const tk = h('div');
    const bx = h('div');
    const bars = UI.bars(bx, { lw: '4.2em' });
    const story = h('div.story', { style: { 'font-size': '15px', 'min-height': '1.8em' } });
    const go = UI.btn('Start training', () => (loop && loop.on ? pause() : run()), 'go');

    const draw = (): void => {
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
        UI.toks(ws, {
          attn: Array.from(fw.att[hd][r]),
          sub: ws.map((_, i) => pct(fw.att[hd][r][i])),
          blank: '?',
          blankSub: '',
        }),
      );
      bars.set(UI.topItems(p, 5, tr.steps > 0 ? 'mat' : null, ['mat']));
      story.textContent = sentence(m.write([], 8, { stop: true, temp: 0.8 }));
      set(
        st,
        h('div', h('b', tr.steps), h('span', 'nudges')),
        h('div', h('b', UI.num(tr.steps * 24)), h('span', 'sentences read')),
        h('div', h('b', (tr.steps ? ema : hist[0]).toFixed(2)), h('span', 'loss')),
      );
      ch.clear();
      if (hist.length > 1) {
        ch.line(hist.map((v, i): Pt => [i * 5, v]));
      }
      const n = tr.steps;
      const startThe = m.next([])[LM.id.the];
      f.say(
        n === 0
          ? '3,643 random numbers. The loss is about ' +
              hist[0].toFixed(1) +
              ', as lost as it can be with 43 words to choose from. Press <b>Start training</b>.'
          : n >= TOTAL
            ? 'Done: ' +
              TOTAL +
              ' nudges, ' +
              UI.num(TOTAL * 24) +
              ' sentences read. It gives <b>mat ' +
              pct(pm) +
              '</b>, and the blank puts ' +
              pct(a) +
              ' of its attention on <b>cat</b>. You have just pretrained a transformer. ' +
              'Press <b>Start again</b> and it will take a slightly different road to the same place.'
            : a > 0.5
              ? 'Watch the highlighter. The blank has learned to look back at <b>cat</b> (' +
                pct(a) +
                '), because that is what tells it where the animal sits. Mat is at ' +
                pct(pm) +
                '.'
              : ema < 1.15
                ? 'Grammar has clicked: an animal, an action, ' +
                  q('on the') +
                  ', a place. It writes proper sentences now, but it has not yet worked out which animal goes where.'
                : startThe > 0.8
                  ? 'First discovery: every sentence starts with ' + q('the') + '. The loss drops sharply for that alone.'
                  : 'The loss is already falling. Each nudge uses 24 sentences.',
      );
    };

    const pause = (): void => {
      if (loop) loop.stop();
      go.textContent = tr.steps >= TOTAL ? 'Trained' : 'Continue';
    };

    const run = (): void => {
      if (tr.steps >= TOTAL) return;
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
      go.disabled = false;
      go.textContent = 'Start training';
      draw();
    };

    UI.add(f.body, [
      h('div.row', go, UI.btn('Start again', reset, 'ghost sm')),
      h(
        'div.cols.c2.mt',
        h('div.stack', st, h('div.pad', ch.el)),
        h(
          'div.stack',
          h('div.pad', h('div.pad-h', 'Where the blank looks'), tk),
          h('div.pad', h('div.pad-h', 'Its guess'), bx),
          h('div.pad', h('div.pad-h', 'It writes'), story),
        ),
      ),
    ]);
    reset();
  },

  /* The trained model's chances next to the plain counts in the library. */
  counts: (host) => {
    const f = UI.fig(host, { do: 'The model next to the library it read', tag: 'real' });
    const M = model();
    let sub: Subject = 'cat';
    const tk = h('div.mt');
    const bx = h('div.mt2');
    const bars = UI.bars(bx, { lw: '4.2em', max: 0.62 });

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
      f.say(
        'Bars are the model. The red ticks are a plain count: in the library, the ' +
          sub +
          ' is on the ' +
          names[0] +
          ' in ' +
          pl[names[0]] +
          ' stories out of 10. Nobody handed the model this table. It rebuilt it from reading. ' +
          'A language model is, in a sense, a compressed copy of the patterns in its library.',
      );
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

    UI.add(f.body, [pick, tk, bx]);
    draw();
  },
});
