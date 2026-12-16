/**
 * Visuals for the lesson "learn" (how a model learns): blank, loss, nudge, lr.
 * The training here is real: the same gradient descent that trains large models, on a 3,643-number transformer.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop, type Chart, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { model, q } from '@/visuals/shared';

/** The running sentence up to the blank. */
const CTX = ['the', 'cat', 'sat', 'on', 'the'];

/** Token numbers -> a readable sentence, with the full stop attached to the last word. */
const sentence = (ids: readonly number[]): string =>
  ids
    .map((c) => LM.vocab[c])
    .join(' ')
    .replace(/ \.$/, '.');

type Which = 'new' | 'old';

type Rate = 'tiny' | 'good' | 'big';

interface RateInfo {
  /** the learning rate */
  lr: number;
  /** what the learner is told after the 12 steps */
  say: string;
}

/** Axis captions on lines of their own: the kit's `xl` runs into the last tick, and its `yl` into a curve that reaches the top. */
const captions = (ch: Chart, x: string, y: string): void => {
  // 10px wider, for the half of the last tick label that the kit lets hang over the edge
  ch.el.setAttribute('viewBox', `0 -14 ${ch.W + 10} ${ch.H + 28}`);
  ch.el.append(s('text', { x: ch.W - 10, y: ch.H + 10, 'text-anchor': 'end' }, x), s('text', { x: 4, y: -3 }, y));
};

export default defineVisuals({
  /* The same design, before and after training. */
  blank: (host) => {
    const f = UI.fig(host, { do: 'The same design, before and after training', tag: 'real', say: 'right' });
    const fresh = new LM.Model(23);
    const M = model();
    let which: Which = 'new';
    const bars = UI.bars(f.side, { lw: '5.2em' });
    // room for two lines, so a long roll does not move the figure
    const story = h('div.story', { style: { 'font-size': '15px', 'min-height': '3.4em' } });

    const write = (): void => {
      story.textContent = sentence((which === 'new' ? fresh : M).write([], 8, { stop: true }));
    };

    const draw = (): void => {
      const m = which === 'new' ? fresh : M;
      const p = m.next(CTX);
      const top = LM.top(p, 1)[0];
      bars.set(UI.topItems(p, 5, which === 'old' ? top.w : null));
      write();
      f.say(
        which === 'new'
          ? 'Random numbers in, noise out. Its favourite here is <b>' +
              top.w +
              '</b> at ' +
              pct(top.p) +
              ', for no reason at all, and its writing is word salad.'
          : 'Same wiring, same count of numbers. Only their values changed, and now it knows where cats sit. ' +
              'The next two lessons are about how the values get from noise to this.',
      );
    };

    const pick = UI.seg<Which>(
      [
        ['new', 'Untrained'],
        ['old', 'Trained'],
      ],
      which,
      (v) => {
        which = v;
        draw();
      },
      { label: 'Which model' },
    );
    const again = h('button.chip', { type: 'button', style: { 'min-height': '30px' }, onclick: write }, 'again');

    UI.add(f.body, [
      UI.toks(CTX, { blank: '?' }),
      h('div.mt', pick),
      h('div.pad.mt', h('div.pad-h', h('span', 'It writes'), again), story),
    ]);
    draw();
  },

  /* The loss curve: -log(chance given to the right word). */
  loss: (host) => {
    const f = UI.fig(host, { do: 'Slide: how much chance did the right word get?', tag: 'Real maths' });
    const ch = UI.chart({
      w: 200,
      h: 130,
      pl: 22,
      x: [0, 1.08],
      y: [0, 5],
      yt: [0, 1, 2, 3, 4, 5],
      xt: [0, 0.5, 1],
      xf: (v) => Math.round(v * 100) + '%',
      yl: 'loss',
      label: 'Loss falls as the chance given to the right word rises',
    });
    const pts: Pt[] = [];
    for (let i = 1; i <= 100; i++) {
      pts.push([i / 100, -Math.log(i / 100)]);
    }
    ch.line(pts);
    const dot = ch.dot(0.49, -Math.log(0.49), 7);
    const big = h('div.big');

    const draw = (v: number): void => {
      const p = v / 100;
      const L = -Math.log(p);
      dot.setAttribute('cx', String(ch.sx(p)));
      dot.setAttribute('cy', String(ch.sy(L)));
      big.textContent = L.toFixed(2);
      f.say(
        p <= 0.05
          ? 'The right word got almost no chance. The loss shoots up: being confidently wrong is punished hardest. ' +
              'A fresh model starts around here.'
          : p < 0.4
            ? 'Some chance for the right word, but not much. There is plenty of loss left to remove.'
            : p <= 0.6
              ? 'About half. Our trained model gives <b>mat 49%</b>, a loss of 0.71. In this library that is as good as it gets, ' +
                'because the cat really is on the mat only half the time.'
              : p < 0.97
                ? 'Most of the chance is on the right word, so the loss is small.'
                : 'Nearly certain, and right. The loss is close to zero: nothing left to fix.',
      );
    };

    const sl = UI.slider({
      label: 'Chance given to the right word',
      min: 1,
      max: 100,
      step: 1,
      value: 49,
      fmt: (v) => v + '%',
      on: draw,
    });

    f.body.appendChild(sl.el);
    f.side.appendChild(
      h('div.loss-pair', h('div.pad', ch.el), h('div.pad', h('div.pad-h', 'Loss'), big, h('p.note.mt', 'Zero would be a perfect guess.'))),
    );
    draw(49);
  },

  /* Real gradient steps on a fresh model, using a single sentence. */
  nudge: (host) => {
    const f = UI.fig(host, { do: 'Nudge a fresh model on one sentence', tag: 'real', cols: 'minmax(0, 1.2fr) minmax(0, 1fr)' });
    const sent = 'the cat sat on the mat .';
    let m: LM.Model;
    let tr: LM.Trainer;
    let hist: number[];
    const bx = h('div.mt.nudge-bars');
    const bars = UI.bars(bx, { lw: '6.4em' });
    const st = h('div.stat');
    const chip = h('span.delta', { 'aria-hidden': 'true' });
    let rise: Loop | null = null;
    const ch = UI.chart({
      w: 300,
      h: 90,
      x: [0, 40],
      y: [0, 4],
      yt: [0, 4],
      xt: [0, 10, 20, 30, 40],
      yl: 'loss',
      label: 'Loss after each nudge',
    });

    const draw = (): void => {
      const pc = m.next(CTX)[LM.id.mat];
      const pd = m.next(['the', 'dog', 'sat', 'on', 'the'])[LM.id.mat];
      const L = hist[hist.length - 1];
      bars.set([
        { t: 'cat → mat', p: pc, cls: 'hot' },
        { t: 'dog → mat', p: pd, cls: 'c-bad' },
      ]);
      set(
        st,
        h('div', h('b', tr.steps), h('span', tr.steps === 1 ? 'nudge' : 'nudges')),
        h('div', h('b', L.toFixed(2)), h('span', 'loss on this sentence')),
        h('div', h('b', '3,643'), h('span', 'numbers moved each time')),
      );
      ch.clear();
      if (hist.length > 1) {
        ch.line(hist.map((v, i): Pt => [i, v]));
      }
      ch.dot(hist.length - 1, L, 5);
      f.say(
        tr.steps === 0
          ? 'A fresh model reads ' + q('the cat sat on the mat.') + ' and gives <b>mat</b> just ' + pct(pc) + '. Press <b>Nudge once</b>.'
          : tr.steps < 8
            ? 'Every number moved a hair, each in the direction that makes this sentence more likely. Mat is now at <b>' +
              pct(pc) +
              '</b>. Small, but it adds up.'
            : pc < 0.9
              ? 'The nudges are adding up: mat is at <b>' + pct(pc) + '</b> and the loss is falling fast.'
              : 'It now gives mat ' +
                pct(pc) +
                '. But look at the red bar: it says mat for a <b>dog</b> too, ' +
                pct(pd) +
                ' sure. It memorised its one sentence. To learn that animals differ, it needs a library.',
      );
    };

    /** A "+3%" that rises from the bar that just grew. */
    const gained = (d: number): void => {
      rise?.stop();
      chip.remove();
      if (Math.round(d * 100) < 1) return;
      chip.textContent = '+' + pct(d);
      bx.appendChild(chip);
      rise = UI.tween(
        host,
        500,
        (t) => {
          chip.style.transform = `translateY(${-16 * t}px)`;
          chip.style.opacity = String(1 - t ** 3);
        },
        () => chip.remove(),
      );
    };

    const step = (n: number): void => {
      const before = m.next(CTX)[LM.id.mat];
      for (let i = 0; i < n && tr.steps < 40; i++) {
        hist.push(tr.step());
      }
      // the last point shows the true loss after the nudge, not the loss measured during it
      hist[hist.length - 1] = m.loss([sent]);
      draw();
      gained(m.next(CTX)[LM.id.mat] - before);
    };

    const reset = (): void => {
      m = new LM.Model(23);
      tr = new LM.Trainer(m, [sent], { batch: 1, lr: 0.01, seed: 3 });
      hist = [m.loss([sent])];
      draw();
    };

    UI.add(f.body, [
      UI.toks(CTX, { blank: 'mat' }),
      h(
        'div.row.mt',
        UI.btn('Nudge once', () => step(1), 'go'),
        UI.btn('10 times', () => step(10), 'ghost sm'),
        UI.btn('Start again', reset, 'ghost sm'),
      ),
      bx,
    ]);
    f.side.appendChild(h('div.stack', st, h('div.pad', ch.el)));
    reset();
  },

  /* Learning rate: a ball taking 12 gradient steps down the valley y = x². */
  lr: (host) => {
    const f = UI.fig(host, { do: 'Pick a step size and take 12 steps downhill', tag: 'sketch' });
    const ch = UI.chart({
      w: 300,
      h: 150,
      x: [-4.2, 4.2],
      y: [0, 18],
      pl: 10,
      pb: 10,
      label: 'A ball stepping down a valley',
    });
    const curve: Pt[] = [];
    for (let x = -4.2; x <= 4.21; x += 0.1) {
      curve.push([x, x * x]);
    }
    const rates: Record<Rate, RateInfo> = {
      tiny: {
        lr: 0.03,
        say: 'After 12 steps it has barely moved. Training would take forever.',
      },
      good: {
        lr: 0.3,
        say: 'Big strides while the slope is steep, smaller ones as it flattens out, and it settles at the bottom. This is what you want.',
      },
      big: {
        lr: 1.03,
        say:
          'Every step overshoots the bottom and lands higher up on the other side. ' +
          'The loss grows instead of shrinking: training has blown up.',
      },
    };
    let cur: Rate = 'good';

    const N = 12;
    let run: Loop | null = null;
    /** how far the ball has got, in steps: 0 to N, fractional while it travels */
    let at = N;

    const draw = (): void => {
      ch.clear();
      ch.line(curve, 'ln2');
      // the slope of x² is 2x, so every step multiplies x by the same amount
      const xs = [-2];
      for (let i = 0; i < N; i++) xs.push(xs[i] * (1 - 2 * rates[cur].lr));
      const path = xs.slice(0, Math.floor(at) + 1).map((x): Pt => [x, x * x]);
      if (path.length > 1) ch.line(path);
      path.forEach((p, i) => {
        ch.dot(p[0], p[1], i === 0 || i === N ? 6 : 3.5);
      });
      if (at < N) {
        // between two steps the ball rolls along the curve
        const i = Math.floor(at);
        const t = (at - i) ** 2 * (3 - 2 * (at - i));
        const x = xs[i] + (xs[i + 1] - xs[i]) * t;
        ch.dot(x, x * x, 6);
      }
      ch.text(-2, 6, 'start', 'svgm', 'middle');
      ch.text(0, 16.5, 'loss', 'svgm', 'middle');
      f.say(rates[cur].say);
    };

    const play = (from: number): void => {
      run?.stop();
      at = from;
      draw();
      btn.textContent = 'Pause';
      run = UI.tween(
        host,
        (N - from) * 250,
        (t) => {
          // undo the tween's ease-out: every step should take the same time
          at = from + (N - from) * (1 - Math.cbrt(1 - t));
          draw();
        },
        () => {
          run = null;
          btn.textContent = 'Play again';
        },
      );
    };
    const btn = UI.btn(
      'Play again',
      () => {
        if (run?.on) {
          run.stop();
          btn.textContent = 'Continue';
        } else play(at < N ? at : 0);
      },
      'ghost sm',
    );

    const pick = UI.seg<Rate>(
      [
        ['tiny', 'Tiny steps'],
        ['good', 'Good steps'],
        ['big', 'Too big'],
      ],
      cur,
      (v) => {
        cur = v;
        play(0);
      },
      { label: 'Learning rate' },
    );

    UI.add(f.body, [pick, h('div.mt', btn)]);
    f.side.appendChild(h('div.pad', ch.el));
    draw();
  },

  /* One number of the trained model, moved: backprop's slope against the slope measured by wiggling it. */
  'slope-check': (host) => {
    const f = UI.fig(host, { do: 'Pick a number, move it, and compare the two slopes', tag: 'real' });
    const M = model();
    const ids = LM.context('the cat sat on the');
    const y = LM.id.mat;
    const at = [M.off.bU + LM.id.mat, M.off.bU + LM.id.sofa, M.off.E + LM.id.cat * LM.D + 13, M.off.Wq + 36];
    const deltas = Array.from({ length: 41 }, (_, i) => (i - 20) / 10);
    const top = 4.6;
    const ch = UI.chart({
      w: 340,
      h: 128,
      x: [-2, 2],
      y: [0, top],
      xt: [-2, 0, 2],
      yt: [0, 1, 2, 3, 4],
      label: 'The loss as one number of the model is moved',
    });
    captions(ch, 'change', 'loss');
    const signed = (v: number, n: number): string => (+v.toFixed(n) > 0 ? '+' : +v.toFixed(n) < 0 ? '−' : '') + Math.abs(v).toFixed(n);
    let index = at[0];
    let curve: Pt[] = [];
    let drawn = 0;
    let glide: Loop | null = null;

    const moved = (d: number): LM.Model => {
      const c = M.clone();
      c.w[index] += d;
      return c;
    };
    const plot = (d: number): void => {
      drawn = d;
      const c = moved(d);
      const L = MX.lastLoss(c, ids, y);
      const g = MX.slope(c, ids, y, index);
      ch.clear();
      ch.line(curve);
      // the straight line stops at the edges of the plot
      let a = Math.max(-2, d - 0.6);
      let b = Math.min(2, d + 0.6);
      if (g !== 0) {
        const [lo, hi] = [d - L / g, d + (top - L) / g].sort((p, r) => p - r);
        a = Math.max(a, lo);
        b = Math.min(b, hi);
      }
      if (a < b)
        ch.line(
          [
            [a, L + g * (a - d)],
            [b, L + g * (b - d)],
          ],
          'ln2',
        );
      ch.dot(d, L);
    };
    const draw = (d: number): void => {
      const c = moved(d);
      const g = MX.slope(c, ids, y, index);
      const [lo, hi] = MX.lossAlong(c, ids, y, index, [-1e-4, 1e-4]);
      const from = drawn;
      glide?.stop();
      glide = UI.tween(host, 300, (t) => plot(from + (d - from) * t));
      f.say(
        'Backprop says the slope here is <b>' +
          signed(g, 3) +
          '</b>. Measured by wiggling the number: <b>' +
          signed((hi - lo) / 2e-4, 3) +
          '</b>. ' +
          (Math.abs(g) < 0.05
            ? 'Nearly flat: this number hardly matters for this guess.'
            : g < 0
              ? 'Downhill to the right: making this number bigger lowers the loss.'
              : 'Uphill to the right: making this number smaller lowers the loss.'),
      );
    };

    const sl = UI.slider({ label: 'Move this number by', min: -2, max: 2, step: 0.05, value: 0, fmt: (v) => signed(v, 2), on: draw });
    const choose = (i: number): void => {
      index = at[i];
      const L = MX.lossAlong(M, ids, y, index, deltas);
      curve = deltas.map((d, k): Pt => [d, L[k]]);
      sl.set(0);
      draw(0);
    };
    const pick = UI.chips<number>(
      [
        [0, 'mat offset'],
        [1, 'sofa offset'],
        [2, 'in “cat”'],
        [3, 'attention'],
      ],
      0,
      choose,
      { label: 'Which number' },
    );
    UI.add(f.body, [h('div.stack', pick, sl.el)]);
    f.side.appendChild(h('div.pad', ch.el));
    choose(0);
  },
});
