/**
 * Visuals for the lesson "shrink" (Shrinking). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { bytes, levels, quantize, type Scheme } from '@/visuals/quant';
import { model, words } from '@/visuals/shared';
import './figures.css';
import { BITS, PLUG, SETTINGS, fileParts, plug, rulerSets, shrunk, table } from './recipe';

const CAT = words('cat', 'sat');
const b = (x: string | number): string => '<b>' + x + '</b>';
/** A number with a real minus sign. */
const num = (x: number, places = 2): string => x.toFixed(places).replace('-', '−');

export default defineVisuals({
  /* Step the bits down: the chances, the size and the loss of the rounded model. */
  'shrink-bits': (host) => {
    const f = UI.fig(host, { do: 'Step the bits down and watch mat', tag: 'real' });
    const M = model();
    const lib = LM.library();
    const full = M.loss(lib).toFixed(3);
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const st = h('div.stat.mt');

    const draw = (bits: number): void => {
      const m = shrunk(bits);
      const p = m.next(CAT);
      const [first, second] = LM.top(p, 2);
      const loss = m.loss(lib);
      bars.set(UI.topItems(p, 5, 'mat', ['mat']));
      set(
        st,
        h('div', h('b', levels(bits)), h('span', 'marks each side')),
        h('div', h('b', UI.num(bytes(M.n, bits))), h('span', 'bytes')),
        h('div', h('b', loss.toFixed(2)), h('span', 'loss')),
      );
      const L = levels(bits);
      const mat = pct(p[LM.id.mat]);
      f.say(
        bits === 8
          ? `8 bits, ${L} marks each side. Mat ${b(mat)}, loss ${b(loss.toFixed(3))}: the unrounded model has ${full}. The tables take ${b(UI.num(bytes(M.n, bits)))} bytes.`
          : bits > 4
            ? `${b(L)} marks each side. The chances wobble by a few points, and the loss is ${b(loss.toFixed(3))}. Nothing is lost yet.`
            : bits === 4
              ? `4 bits, ${L} marks each side. Mat still leads with ${b(mat)}, and the loss has only gone from ${full} to ${b(loss.toFixed(3))}. The tables take ${b(UI.num(bytes(M.n, bits)))} bytes.`
              : bits === 3
                ? `3 bits, ${L} marks each side. Mat leads, but ${second.w} has climbed to ${b(pct(second.p))} and chair is nearly gone. Loss ${b(loss.toFixed(3))}.`
                : `2 bits: one mark each side and zero. The model is gone. No word gets more than ${b(pct(first.p))}, and the loss, ${b(loss.toFixed(2))}, is worse than a blind guess (${Math.log(LM.V).toFixed(2)}).`,
      );
    };

    UI.add(f.body, [
      UI.toks(CAT, { blank: '?' }),
      h('div.mt', h('div.pad-h', 'Bits for each number'), UI.chips<number>(BITS, BITS[0], draw, { label: 'Bits for each number' })),
    ]);
    UI.add(f.side, [barBox, st]);
    draw(BITS[0]);
  },

  /* Eight numbers and the marks they are rounded to, on two kinds of ruler. */
  'shrink-ruler': (host) => {
    const f = UI.fig(host, { do: 'Switch the ruler and see where each number lands', tag: 'real' });
    const sets = rulerSets();
    let which: 'balanced' | 'lopsided' = 'balanced';
    let scheme: Scheme = 'absmax';

    const W = 320;
    const Y = 122;
    const xOf = (set: keyof typeof sets): ((v: number) => number) => {
      const all = [...sets[set].absmax.ticks, ...sets[set].zero.ticks].map((t) => t.at).concat(sets[set].absmax.values);
      const lo = Math.min(...all);
      const hi = Math.max(...all);
      return (v) => 16 + ((v - lo) / (hi - lo)) * (W - 32);
    };
    interface Scene {
      dots: number[];
      lands: number[];
      /** always eight, so a ruler with seven marks can glide into one with eight */
      ticks: number[];
    }
    const sceneOf = (): Scene => {
      const r = sets[which][scheme];
      const x = xOf(which);
      const ticks = r.ticks.map((t) => x(t.at));
      while (ticks.length < 8) ticks.push(ticks[ticks.length - 1]);
      return { dots: r.values.map(x), lands: r.lands.map(x), ticks };
    };

    const dots = Array.from({ length: 8 }, () => s('circle', { r: 4.5, fill: 'var(--deep)' }));
    const drops = Array.from({ length: 8 }, () => s('line', { stroke: 'var(--deep)', 'stroke-width': 1.25, opacity: 0.55 }));
    const ticks = Array.from({ length: 8 }, () => s('line', { y1: Y - 7, y2: Y + 7, stroke: 'var(--ink)', 'stroke-width': 1.5 }));
    const codes = Array.from({ length: 8 }, () => s('text', { class: 'svgm', y: Y + 23, 'text-anchor': 'middle' }));
    const kept = s('text', { class: 'svgt', x: W / 2, y: Y + 46, 'text-anchor': 'middle' });
    const svg = s(
      'svg',
      { viewBox: `0 0 ${W} ${Y + 54}`, width: '100%', role: 'img', 'aria-label': 'Eight numbers and the marks they are rounded to' },
      s('line', { x1: 8, x2: W - 8, y1: Y, y2: Y, stroke: 'var(--ink)', 'stroke-width': 1.5 }),
      drops,
      ticks,
      dots,
      codes,
      kept,
    );

    const paint = (c: Scene): void => {
      c.dots.forEach((x, i) => {
        const y = 10 + i * 12;
        dots[i].setAttribute('cx', x.toFixed(1));
        dots[i].setAttribute('cy', String(y));
        const d = drops[i];
        d.setAttribute('x1', x.toFixed(1));
        d.setAttribute('y1', String(y));
        d.setAttribute('x2', c.lands[i].toFixed(1));
        d.setAttribute('y2', String(Y - 7));
      });
      c.ticks.forEach((x, i) => {
        ticks[i].setAttribute('x1', x.toFixed(1));
        ticks[i].setAttribute('x2', x.toFixed(1));
        codes[i].setAttribute('x', x.toFixed(1));
      });
    };

    let shown = sceneOf();
    let glide: Loop | null = null;
    const draw = (): void => {
      const r = sets[which][scheme];
      codes.forEach((t, i) => (t.textContent = i < r.ticks.length ? String(r.ticks[i].code).replace('-', '−') : ''));
      kept.textContent = 'stored: ' + r.stored.map((q) => String(q).replace('-', '−')).join('  ');
      const from = shown;
      const to = sceneOf();
      const mix = (a: number[], z: number[], t: number): number[] => a.map((v, i) => v + (z[i] - v) * t);
      glide?.stop();
      glide = UI.tween(host, 400, (t) => {
        shown = { dots: mix(from.dots, to.dots, t), lands: mix(from.lands, to.lands, t), ticks: mix(from.ticks, to.ticks, t) };
        paint(shown);
      });
      const centred = sets[which].absmax;
      const low = which === 'lopsided' ? Math.min(...r.values) : Math.min(...table('E'));
      const high = which === 'lopsided' ? Math.max(...r.values) : Math.max(...table('E'));
      const span = `${b(num(low))} to ${b(num(high))}`;
      f.say(
        which === 'balanced'
          ? scheme === 'absmax'
            ? `The ruler runs from ${b(num(-high))} to ${b('+' + num(high))}, the largest size in the table. Gap between marks: ${b(num(r.gap))}. No number moves by more than half a gap, ${b(num(r.gap / 2, 3))}.`
            : `This table has numbers on both sides of zero, so the two rulers are close: gap ${b(num(centred.gap))} against ${b(num(r.gap))}.`
          : scheme === 'absmax'
            ? `These numbers run from ${span}. A ruler centred on zero wastes its upper marks: ${b(r.unused)} of the ${r.ticks.length} are never used.`
            : `Now the ruler runs where the numbers are, from ${span}. The gap shrinks from ${b(num(centred.gap))} to ${b(num(r.gap))}. This is the ${b('zero-point')} ruler.`,
      );
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.seg<'balanced' | 'lopsided'>(
          [
            ['balanced', 'Balanced'],
            ['lopsided', 'Lopsided'],
          ],
          which,
          (v) => {
            which = v;
            draw();
          },
          { label: 'Numbers' },
        ),
        UI.seg<Scheme>(
          [
            ['absmax', 'From the largest size'],
            ['zero', 'From lowest to highest'],
          ],
          scheme,
          (v) => {
            scheme = v;
            draw();
          },
          { wrap: true, label: 'Ruler' },
        ),
      ),
    ]);
    f.side.appendChild(svg);
    paint(shown);
    draw();
  },

  /* Everything in the model file, to scale, at a choice of bits. */
  'shrink-file': (host) => {
    const f = UI.fig(host, { do: 'Tap a part of the file, then change the bits', tag: 'Real sizes', say: 'right' });
    let bits = 32;
    let sel: number | null = null;
    const total = (bt: number): number => fileParts(bt).reduce((n, p) => n + p.bytes, 0);
    const buttons = fileParts(bits).map((p, i) =>
      h(
        'button',
        {
          type: 'button',
          onclick: () => {
            sel = i;
            draw();
          },
        },
        h('span', p.name),
        h('span'),
      ),
    );
    const st = h('div.stat');

    const draw = (): void => {
      const parts = fileParts(bits);
      const all = total(bits);
      const tables = parts.reduce((n, p) => n + (p.numbers ? p.bytes : 0), 0);
      parts.forEach((p, i) => {
        const el = buttons[i];
        el.style.setProperty('--b', ((p.bytes / all) * 10).toFixed(2));
        el.classList.toggle('on', sel === i);
        el.setAttribute('aria-pressed', String(sel === i));
        el.lastElementChild!.textContent = UI.num(p.bytes) + ' B';
      });
      set(
        st,
        h('div', h('b', UI.num(all)), h('span', 'bytes in all')),
        h('div', h('b', UI.num(tables)), h('span', 'of which tables')),
        h('div', h('b', num(total(32) / all, 1) + '×'), h('span', 'times smaller than 32 bits')),
      );
      const p = sel == null ? null : parts[sel];
      const [d, heads, sw, len, voc] = SETTINGS;
      f.say(
        !p
          ? `At ${b(bits)} bits the whole file is ${b(UI.num(all))} bytes. The tables are ${b(pct(tables / all))} of it.`
          : sel === 0
            ? `Vectors of ${d}, ${heads} highlighters, ${sw} switches, texts of ${len} tokens, ${voc} words. Without these the tables are a heap of numbers.`
            : sel === 1
              ? `The ${voc} words, in order. ${b(UI.num(p.bytes))} bytes. Words are not rounded, so this part does not shrink.`
              : bits === 32
                ? `${b(UI.num(p.numbers))} numbers at 32 bits: ${b(UI.num(p.bytes))} bytes.`
                : `${b(UI.num(p.numbers))} numbers at ${bits} bits: ${b(UI.num(p.bytes))} bytes. At 32 bits it was ${b(UI.num(p.numbers * 4))}.`,
      );
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<number>(
          [32, 16, 8, 4].map((v) => [v, v + ' bits'] as const),
          bits,
          (v) => {
            bits = v;
            sel = null;
            draw();
          },
          { label: 'Bits' },
        ),
        h('div.file', buttons),
      ),
    ]);
    f.side.appendChild(st);
    draw();
  },

  /* Train a real plug-in on top of the 4-bit model. */
  'shrink-plug': (host) => {
    const f = UI.fig(host, { do: 'Train a plug-in on the 4-bit model', tag: 'real' });
    const base = shrunk(PLUG.bits);
    const ship = LM.shipLibrary();
    const before = base.loss(ship);
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '5.2em' });
    const st = h('div.stat');
    let m = base;
    let steps = 0;
    let loop: Loop | null = null;

    const draw = (): void => {
      const p = m.next(CAT);
      const loss = m === base ? before : m.loss(ship);
      bars.set(UI.topItems(p, 5, LM.top(p, 1)[0].w));
      set(
        st,
        h('div', h('b', UI.num(bytes(base.n, PLUG.bits))), h('span', 'bytes in the base, frozen at 4 bits')),
        h('div', h('b', PLUG.rank * (LM.D + LM.V)), h('span', 'plug-in numbers')),
        h('div', h('b', loss.toFixed(2)), h('span', 'ship loss')),
      );
      f.say(
        steps === 0
          ? `This is the 4-bit model from the first figure: mat ${b(pct(p[LM.id.mat]))}. Its tables are frozen. Only the ${b(PLUG.rank * (LM.D + LM.V))} numbers of the plug-in will train, on the ${ship.length} ship stories.`
          : steps < PLUG.steps
            ? `Training the plug-in: ${steps} of ${PLUG.steps} nudges.`
            : `Ship loss ${b(before.toFixed(2))} → ${b(loss.toFixed(2))}. The cat is on the deck (${b(pct(p[LM.id.deck]))}). The base is still ${b(UI.num(bytes(base.n, PLUG.bits)))} bytes, and not one of its numbers moved.`,
      );
    };

    const reset = (): void => {
      loop?.stop();
      m = base;
      steps = 0;
      go.disabled = false;
      go.textContent = 'Train the plug-in';
      draw();
    };

    const go = UI.btn(
      'Train the plug-in',
      () => {
        if (steps >= PLUG.steps) return reset();
        const run = plug();
        m = run.model;
        go.disabled = true;
        go.textContent = 'Training…';
        const work = (n: number): boolean => {
          for (let i = 0; i < n && run.trainer.steps < PLUG.steps; i++) run.trainer.step();
          steps = run.trainer.steps;
          draw();
          if (steps < PLUG.steps) return true;
          go.disabled = false;
          go.textContent = 'Start again';
          return false;
        };
        if (!UI.motion()) {
          work(PLUG.steps);
          return;
        }
        loop = UI.loop(host, () => work(10));
        loop.stopped = reset;
      },
      'go',
    );

    UI.add(f.body, [h('div.stack', st, h('div.row', go))]);
    f.side.appendChild(barBox);
    reset();
  },

  /* The gap between marks in each of the twelve tables. */
  'shrink-error': (host) => {
    const f = UI.fig(host, { do: 'Pick the bits and compare the tables', tag: 'real' });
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
    const size = (k: LM.PartName): number => Math.max(...Array.from(table(k), Math.abs));
    const bySize = [...keys].sort((x, y) => size(y) - size(x));
    const widest = bySize[0];
    const narrowest = bySize[bySize.length - 1];

    const draw = (bits: number): void => {
      const gap = (k: LM.PartName): number => quantize(table(k), bits).scale;
      bars.set(
        keys.map((k) => ({ t: k, p: gap(k), v: gap(k).toFixed(3), cls: k === widest ? 'hot' : '' })),
        { max: gap(widest) },
      );
      bars.el.querySelectorAll('.t').forEach((t, i) => (t.innerHTML = names[keys[i]]));
      f.say(
        `At ${b(bits)} bits the widest gap is in ${b(names[widest])} (${b(gap(widest).toFixed(3))}), which holds the largest number, ${b(size(widest).toFixed(2))}. ${names[narrowest]} has the narrowest.`,
      );
    };

    UI.add(f.body, [
      UI.chips<number>(
        [8, 4, 3, 2].map((v) => [v, v + ' bits'] as const),
        4,
        draw,
        { label: 'Bits for each number' },
      ),
    ]);
    draw(4);
  },
});
