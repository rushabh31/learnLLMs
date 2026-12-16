/**
 * Visuals for the lesson "calibrate" (Careful rounding). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { levels } from '@/visuals/quant';
import { model, words } from '@/visuals/shared';
import './figures.css';
import { BITS, CALIB, LENGTHS, OUTLIER_BITS, blind, share, watched, zeros, type Bits, type Search } from './recipe';

const CAT = words('cat', 'sat');
const b = (x: string | number): string => '<b>' + x + '</b>';
const BIT_CHIPS = BITS.map((v) => [v, v + ' bits'] as const);

/**
 * Run a search to its end, one table per frame, then call `done`. With reduced motion, or when the search is already
 * finished, it is done at once. `left` is called if the reader leaves half-way; calling this again carries on.
 */
function finish(host: HTMLElement, search: Search, o: { each: () => void; done: () => void; left: () => void }): Loop | null {
  if (!UI.motion()) while (search.step());
  if (search.done === search.total) {
    o.done();
    return null;
  }
  o.each();
  const loop = UI.loop(host, () => {
    search.step();
    if (search.done < search.total) {
      o.each();
      return true;
    }
    o.done();
    return false;
  });
  loop.stopped = o.left;
  return loop;
}

export default defineVisuals({
  /* The same bits, rounded blind and rounded with the model watching. */
  'cal-watch': (host) => {
    const f = UI.fig(host, { do: 'Switch on the watching, then try other bit widths', tag: 'real' });
    const lib = LM.library();
    let bits: Bits = 2;
    let on = false;
    let loop: Loop | null = null;
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const st = h('div.stat');
    const loss = new Map<LM.Model, number>();
    const lossOf = (m: LM.Model): number => {
      let l = loss.get(m);
      if (l == null) loss.set(m, (l = m.loss(lib)));
      return l;
    };

    const label = (t: string): void => {
      modes.querySelectorAll('button')[1].textContent = t;
    };
    const paint = (): void => {
      const search = watched(bits);
      const ready = search.done === search.total;
      const show = on && ready;
      const m = show ? search.model : blind(bits);
      const p = m.next(CAT);
      const top = LM.top(p, 1)[0];
      bars.set(UI.topItems(p, 4, top.w, ['mat']));
      const lb = lossOf(blind(bits));
      set(
        st,
        h('div', { cls: show ? '' : 'on' }, h('b', lb.toFixed(2)), h('span', 'loss, blind')),
        h('div', { cls: show ? 'on' : '' }, h('b', show ? lossOf(search.model).toFixed(2) : '?'), h('span', 'loss, watching')),
      );
      if (on && !ready) {
        f.say(`Trying ${b(LENGTHS.length)} lengths of ruler for each table: ${search.done} of ${search.total} tables done.`);
        return;
      }
      const marks = 2 * levels(bits) + 1;
      if (!show)
        f.say(
          bits === 2
            ? `Three marks, each ruler stretched to its largest number. No word gets more than ${b(pct(top.p))}. Loss ${b(lb.toFixed(2))}.`
            : `${marks} marks, each ruler stretched to its largest number. Mat ${b(pct(p[LM.id.mat]))}, loss ${b(lb.toFixed(3))}. Now switch on the watching.`,
        );
      else {
        const lw = lossOf(search.model);
        f.say(
          bits === 2
            ? `The same three marks, with each ruler ending where the miss on ${CALIB.length} sentences is smallest. Mat is back on top with ${b(pct(p[LM.id.mat]))}, and the loss fell from ${lb.toFixed(2)} to ${b(lw.toFixed(2))}.`
            : bits === 3
              ? `Loss ${b(lb.toFixed(3))} → ${b(lw.toFixed(3))}. That comes close to the blind model at 4 bits (${b(lossOf(blind(4)).toFixed(3))}): nearly a whole bit, saved by care.`
              : `Loss ${b(lb.toFixed(3))} → ${b(lw.toFixed(3))}. With ${marks} marks there was little to rescue.`,
        );
      }
    };
    const go = (): void => {
      loop?.stop();
      loop = null;
      label('Watching');
      if (!on) return paint();
      loop = finish(host, watched(bits), {
        each: () => {
          label('Trying rulers…');
          paint();
        },
        done: () => {
          label('Watching');
          paint();
        },
        left: () => {
          on = false;
          modes.setValue('blind');
          label('Watching');
          paint();
        },
      });
    };

    const modes = UI.seg<'blind' | 'watch'>(
      [
        ['blind', 'Blind'],
        ['watch', 'Watching'],
      ],
      'blind',
      (v) => {
        on = v === 'watch';
        go();
      },
      { label: 'Rounding' },
    );
    UI.add(f.body, [
      h(
        'div.stack',
        UI.toks(CAT, { blank: '?' }),
        modes,
        UI.chips<Bits>(
          BIT_CHIPS,
          bits,
          (v) => {
            bits = v;
            go();
          },
          { label: 'Bits for each number' },
        ),
      ),
    ]);
    UI.add(f.side, [h('div.stack', barBox, st)]);
    paint();
  },

  /* Eight numbers on a 3-bit ruler, one of which can be pushed far away from the rest. */
  'cal-outlier': (host) => {
    const f = UI.fig(host, { do: 'Push one number away from the rest', tag: 'Real maths' });
    let stray = 0.3;
    let shared = false;

    const W = 320;
    const Y = 80;
    const num = (x: number, places = 2): string => x.toFixed(places).replace('-', '−');
    const L = levels(OUTLIER_BITS);
    interface Scene {
      dots: number[];
      lands: number[];
    }
    // the ruler always fills the width, so a far stray number squeezes the others together
    const sceneOf = (): Scene => {
      const o = share(stray, shared);
      const x = (v: number): number => W / 2 + (v / (o.gap * L)) * (W / 2 - 16);
      return { dots: o.numbers.map(x), lands: o.rounded.map(x) };
    };
    const dots = Array.from({ length: 8 }, (_, i) => s('circle', { r: 4, fill: i === 7 ? 'var(--bad)' : 'var(--deep)' }));
    const drops = Array.from({ length: 8 }, (_, i) =>
      s('line', { stroke: i === 7 ? 'var(--bad)' : 'var(--deep)', 'stroke-width': 1.25, opacity: 0.55 }),
    );
    const ends = [-1, 1].map((side) =>
      s('text', { class: 'svgm', x: W / 2 + side * (W / 2 - 16), y: Y + 24, 'text-anchor': side < 0 ? 'start' : 'end' }),
    );
    const svg = s(
      'svg',
      { viewBox: `0 0 ${W} ${Y + 30}`, width: '100%', role: 'img', 'aria-label': 'Eight numbers and the marks they are rounded to' },
      s('line', { x1: 8, x2: W - 8, y1: Y, y2: Y, stroke: 'var(--ink)', 'stroke-width': 1.5 }),
      Array.from({ length: 2 * L + 1 }, (_, i) => {
        const x = 16 + (i / (2 * L)) * (W - 32);
        return s('line', { x1: x, x2: x, y1: Y - 7, y2: Y + 7, stroke: 'var(--ink)', 'stroke-width': 1.5 });
      }),
      drops,
      dots,
      ends,
      s('text', { class: 'svgm', x: W / 2, y: Y + 24, 'text-anchor': 'middle' }, '0'),
    );
    const place = (c: Scene): void => {
      c.dots.forEach((x, i) => {
        const y = 8 + i * 8;
        dots[i].setAttribute('cx', x.toFixed(1));
        dots[i].setAttribute('cy', String(y));
        drops[i].setAttribute('x1', x.toFixed(1));
        drops[i].setAttribute('y1', String(y));
        drops[i].setAttribute('x2', c.lands[i].toFixed(1));
        drops[i].setAttribute('y2', String(Y - 7));
      });
    };

    const st = h('div.stat');
    let shown = sceneOf();
    let glide: Loop | null = null;
    const draw = (): void => {
      const o = share(stray, shared);
      const end = o.gap * L;
      ends[0].textContent = num(-end, 1);
      ends[1].textContent = '+' + num(end, 1);
      const from = shown;
      const to = sceneOf();
      const mix = (a: number[], z: number[], t: number): number[] => a.map((v, i) => v + (z[i] - v) * t);
      glide?.stop();
      glide = UI.tween(host, 300, (t) => {
        shown = { dots: mix(from.dots, to.dots, t), lands: mix(from.lands, to.lands, t) };
        place(shown);
      });
      set(
        st,
        h('div', h('b', o.lost + ' of 8'), h('span', 'numbers rounded to zero')),
        h('div', h('b', num(o.answer)), h('span', 'the answer, which should be ' + num(o.should))),
      );
      const k = num(o.k, Math.abs(o.k - Math.round(o.k)) < 1e-6 ? 0 : 1);
      f.say(
        shared
          ? o.k === 1
            ? 'This number is already as small as the others, so there is nothing to share. Push it away first.'
            : `The big number is divided by ${b(k)} and its input multiplied by ${b(k)}. Their product is the same, ${b(num(o.product))}. Now the ruler ends at ${b(num(end, 1))} and ${b(o.lost)} numbers are lost.`
          : o.lost === 0
            ? `All eight are alike. The ruler fits them, and ${b(0)} are rounded to zero.`
            : `The ruler must reach ${b(num(end, 1))}, so its marks are ${b(num(o.gap, 1))} apart. ${b(o.lost)} of the 8 numbers fall on zero. They are gone.`,
      );
    };

    const slide = UI.slider({
      label: 'The stray number',
      min: 0.3,
      max: 6,
      step: 0.1,
      value: stray,
      fmt: (v) => v.toFixed(1),
      lo: 'like the others',
      hi: 'far away',
      on: (v) => {
        stray = v;
        draw();
      },
    });
    UI.add(f.body, [
      h(
        'div.stack',
        slide.el,
        UI.seg<'leave' | 'share'>(
          [
            ['leave', 'Leave it'],
            ['share', 'Share the load'],
          ],
          'leave',
          (v) => {
            shared = v === 'share';
            draw();
          },
          { label: 'Before rounding' },
        ),
      ),
    ]);
    UI.add(f.side, [svg, st]);
    place(shown);
    draw();
  },

  /* Where the search ended each of the twelve rulers. */
  'cal-clips': (host) => {
    const f = UI.fig(host, { do: 'Pick the bits and see where each ruler ends', tag: 'real' });
    const M = model();
    const keys = Object.keys(M.off) as LM.PartName[];
    const names: Record<LM.PartName, string> = {
      E: 'E',
      P: 'P',
      Wq: 'W<sub>Q</sub>',
      Wk: 'W<sub>K</sub>',
      Wv: 'W<sub>V</sub>',
      Wo: 'W<sub>O</sub>',
      W1: 'W<sub>1</sub>',
      b1: 'b<sub>1</sub>',
      W2: 'W<sub>2</sub>',
      b2: 'b<sub>2</sub>',
      U: 'U',
      bU: 'b',
    };
    const bars = UI.bars(f.side, { lw: '2.1em' });
    let loop: Loop | null = null;

    const paint = (bits: Bits): void => {
      const search = watched(bits);
      bars.set(
        keys.map((k) => {
          const c = search.clips[k];
          return { t: k, p: c ?? 0, v: c == null ? '…' : pct(c), cls: k === 'U' ? 'hot' : '' };
        }),
      );
      bars.el.querySelectorAll('.t').forEach((t, i) => (t.innerHTML = names[keys[i]]));
      const c = search.clips.U;
      if (search.done < search.total || c == null)
        return f.say(`Trying rulers at ${b(bits)} bits: ${search.done} of ${search.total} tables done.`);
      f.say(
        `At ${b(bits)} bits the output table U’s ruler ends at ${b(pct(c))} of its largest number. With a full ruler ${b(zeros('U', bits, 1))} of its ${M.sz.U} numbers round to zero. With this one, ${b(zeros('U', bits, c))}.`,
      );
    };
    const run = (bits: Bits): void => {
      loop?.stop();
      loop = finish(host, watched(bits), {
        each: () => paint(bits),
        done: () => paint(bits),
        left: () => f.say('Tap a number of bits to finish trying the rulers.'),
      });
    };

    UI.add(f.body, [UI.chips<Bits>(BIT_CHIPS, 2, run, { label: 'Bits for each number' })]);
    run(2);
  },
});
