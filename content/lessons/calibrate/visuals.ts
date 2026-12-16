/**
 * Visuals for the lesson "calibrate" (Careful rounding). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { levels } from '@/visuals/quant';
import { model, words } from '@/visuals/shared';
import './figures.css';
import { BITS, CALIB, INPUT, LENGTHS, OUTLIER_BITS, blind, share, watched, zeros, type Bits, type Search } from './recipe';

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
    const f = UI.fig(host, { do: 'Compare two rulers at the same bit width', tag: 'real' });
    const lib = LM.library();
    let bits: Bits = 2;
    let on = false;
    let loop: Loop | null = null;
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const st = h('div.stat', { cls: 'depth-closer' });
    const clipValue = h('b.scientist-value', { cls: 'depth-full' });
    const marksTrack = h('div.cal-marks', { role: 'img' });
    const ruler = h('div.cal-ruler', marksTrack);
    const matLabel = h('b');
    const baseline = h('div.cal-mat', matLabel, h('div.cal-mat-track', h('i'), h('em')));
    const progress = h('progress', { 'aria-label': 'Tables calibrated' });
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
      bars.set(UI.topItems(p, 3, top.w).filter((item) => item.t !== 'mat'));
      const lb = lossOf(blind(bits));
      set(
        st,
        h('div', { cls: show ? '' : 'on' }, h('b', lb.toFixed(2)), h('span', 'full ruler loss')),
        h('div', { cls: show ? 'on' : '' }, h('b', show ? lossOf(search.model).toFixed(2) : '?'), h('span', 'calibrated loss')),
      );
      const marks = 2 * levels(bits) + 1;
      const clip = show ? (search.clips.U ?? 1) : 1;
      ruler.style.setProperty('--clip', pct(clip));
      clipValue.textContent = `U · ±${pct(clip)}`;
      marksTrack.setAttribute('aria-label', `Output ruler: ${marks} marks, endpoints at ±${pct(clip)} of full range`);
      if (marksTrack.childElementCount !== marks)
        set(
          marksTrack,
          Array.from({ length: marks }, () => h('i')),
        );
      const initial = blind(bits).next(CAT)[LM.id.mat];
      baseline.style.setProperty('--start', 100 * initial + '%');
      baseline.style.setProperty('--now', 100 * p[LM.id.mat] + '%');
      matLabel.textContent = `mat · ${pct(p[LM.id.mat])}`;
      progress.hidden = !on || ready;
      progress.max = search.total;
      progress.value = search.done;
      if (on && !ready) {
        f.say(`Trying ${b(LENGTHS.length)} lengths of ruler for each table: ${search.done} of ${search.total} tables done.`);
        return;
      }
      f.say({
        idea: show
          ? `${marks} marks either way. Mat: ${pct(initial)} → ${pct(p[LM.id.mat])}.`
          : `The full ruler has ${marks} marks. Mat gets ${pct(initial)}.`,
        closer: show
          ? `Library loss: ${lb.toFixed(2)} with full rulers → ${lossOf(search.model).toFixed(2)} calibrated.`
          : `Full-ruler library loss: ${lb.toFixed(2)}. Select Calibrated to compare.`,
        full: `U clip: ${pct(clip)}. The ${CALIB.length} calibration sentences also appear in the ${lib.length}-sentence evaluation.`,
      });
    };
    const go = (): void => {
      loop?.stop();
      loop = null;
      label('Calibrated');
      if (!on) return paint();
      loop = finish(host, watched(bits), {
        each: () => {
          label('Calibrating…');
          paint();
        },
        done: () => {
          label('Calibrated');
          paint();
        },
        left: () => {
          on = false;
          modes.setValue('blind');
          label('Calibrated');
          paint();
        },
      });
    };

    const modes = UI.seg<'blind' | 'watch'>(
      [
        ['blind', 'Full ruler'],
        ['watch', 'Calibrated'],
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
        ruler,
        clipValue,
        progress,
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
    UI.add(f.side, [h('div.stack', baseline, barBox, st)]);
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
    const tags = dots.map(() => s('text', { class: 'svgm cal-source depth-full', 'text-anchor': 'end' }));
    const drops = Array.from({ length: 8 }, (_, i) =>
      s('line', { stroke: i === 7 ? 'var(--bad)' : 'var(--deep)', 'stroke-width': 1.25, opacity: 0.55 }),
    );
    const ends = [-1, 1].map((side) =>
      s('text', { class: 'svgm', x: W / 2 + side * (W / 2 - 16), y: Y + 24, 'text-anchor': side < 0 ? 'start' : 'end' }),
    );
    const zeroNote = s('text', { class: 'svgm', x: W / 2, y: Y + 24, 'text-anchor': 'middle' });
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
      tags,
      ends,
      zeroNote,
    );
    const place = (c: Scene): void => {
      c.dots.forEach((x, i) => {
        const y = 11 + i * 8;
        const right = x < 45 || (x < W - 40 && i % 2 === 0);
        tags[i].setAttribute('text-anchor', right ? 'start' : 'end');
        tags[i].setAttribute('x', String(x + (right ? 6 : -6)));
        tags[i].setAttribute('y', String(y + 3));
        dots[i].setAttribute('cx', x.toFixed(1));
        dots[i].setAttribute('cy', String(y));
        drops[i].setAttribute('x1', x.toFixed(1));
        drops[i].setAttribute('y1', String(y));
        drops[i].setAttribute('x2', c.lands[i].toFixed(1));
        drops[i].setAttribute('y2', String(Y - 7));
      });
    };

    const st = h('div.stat', { cls: 'depth-closer' });
    let shown = sceneOf();
    let glide: Loop | null = null;
    const draw = (): void => {
      const o = share(stray, shared);
      const end = o.gap * L;
      tags.forEach((tag, i) => {
        tag.textContent = i === 7 ? num(o.numbers[i]) : String(i + 1);
      });
      svg.setAttribute('aria-label', 'Rounding ' + o.numbers.map((v) => num(v)).join(', ') + '. ' + o.lost + ' land at zero.');
      zeroNote.textContent = '0';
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
        h('div', h('b', num(o.answer)), h('span', 'rounded result · error ' + num(Math.abs(o.answer - o.should)))),
      );
      f.say({
        idea: shared ? 'The stray number got smaller and its input got larger.' : 'A longer ruler spreads all seven marks farther apart.',
        closer: `${o.lost} of 8 numbers land on zero. Absolute result error: ${num(Math.abs(o.answer - o.should))}.`,
        full: `Before rounding: ${num(stray)} × ${num(INPUT)} = ${num(o.numbers[7])} × ${num(o.inputs[7])} = ${num(o.product)} (unrounded factors).`,
      });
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
      Wq: 'WQ',
      Wk: 'WK',
      Wv: 'WV',
      Wo: 'WO',
      W1: 'W1',
      b1: 'b1',
      W2: 'W2',
      b2: 'b2',
      U: 'U',
      bU: 'b',
    };
    const rulers = h('div.cal-table-rulers');
    const zeroCount = h('b.scientist-value', { cls: 'depth-full' });
    UI.add(f.side, [rulers, zeroCount]);
    set(
      rulers,
      keys.map((key) => {
        const label = h('span');
        label.innerHTML = names[key];
        return h('div.cal-table-row', label, h('span.cal-table-ruler', h('i')), h('b', { cls: 'depth-closer' }, '…'));
      }),
    );
    let loop: Loop | null = null;

    const paint = (bits: Bits): void => {
      const search = watched(bits);
      rulers.querySelectorAll<HTMLDivElement>('.cal-table-row').forEach((row, i) => {
        const clip = search.clips[keys[i]];
        row.style.setProperty('--clip', pct(clip ?? 0));
        row.lastElementChild!.textContent = clip == null ? '…' : pct(clip);
      });
      const c = search.clips.U;
      zeroCount.textContent = c == null ? '' : `U zero landings · ${zeros('U', bits, c)} / ${M.sz.U}`;
      if (search.done < search.total || c == null)
        return f.say(`Trying rulers at ${b(bits)} bits: ${search.done} of ${search.total} tables done.`);
      f.say({
        idea: 'Each table gets its own ruler. Dashed tails show the unused range.',
        closer: `At ${bits} bits the output ruler U uses ${pct(c)} of its full range.`,
        full: `U: c = ${c.toFixed(2)}. ${zeros('U', bits, 1)} of ${M.sz.U} values round to zero at c = 1, versus ${zeros('U', bits, c)} here.`,
      });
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
