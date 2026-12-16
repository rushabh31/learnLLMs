/**
 * Visuals for the lesson "shrink" (Shrinking). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { bytes, levels, quantize, type Scheme } from '@/visuals/quant';
import { model, words } from '@/visuals/shared';
import './figures.css';
import { BITS, PLUG, fileParts, plug, rulerSets, shrunk, table } from './recipe';

const CAT = words('cat', 'sat');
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
    const matline = h('div.shrink-reference', h('b'), h('div', h('i'), h('em')));
    const width = h('div.shrink-reference.packed', h('b'), h('div', h('i')));
    const lossKey = h('div.scientist-value', { cls: 'depth-closer' });
    const byteKey = h('div.scientist-value', { cls: 'depth-full' });

    const draw = (bits: number): void => {
      const m = shrunk(bits);
      const p = m.next(CAT);
      const loss = m.loss(lib);
      lossKey.textContent = `Loss · ${full} → ${loss.toFixed(3)}`;
      byteKey.textContent = `${UI.num(bytes(M.n, bits))} B weight payload`;
      bars.set(UI.topItems(p, 4, 'mat').filter((item) => item.t !== 'mat'));
      const L = levels(bits);
      const start = M.next(CAT)[LM.id.mat];
      matline.style.setProperty('--start', 100 * start + '%');
      matline.style.setProperty('--live', 100 * p[LM.id.mat] + '%');
      matline.firstElementChild!.textContent = `mat · ${pct(p[LM.id.mat])}`;
      width.style.setProperty('--packed', (bits / 32) * 100 + '%');
      width.firstElementChild!.textContent = `${bits} of 32 bits per weight`;
      f.say({
        idea: `Mat: ${pct(start)} before rounding → ${pct(p[LM.id.mat])} at ${bits} bits.`,
        closer: `${2 * L + 1} marks per ruler. Library loss ${full} → ${loss.toFixed(3)}.`,
        full: `L = 2^(${bits}−1) − 1 = ${L}. Payload: ceil(${M.n} × ${bits} / 8) = ${UI.num(bytes(M.n, bits))} B.`,
      });
    };

    UI.add(f.body, [
      UI.toks(CAT, { blank: '?' }),
      width,
      h('div.mt', h('div.pad-h', 'Bits for each number'), UI.chips<number>(BITS, BITS[0], draw, { label: 'Bits for each number' })),
    ]);
    UI.add(f.side, [matline, barBox, lossKey, byteKey]);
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
    const codes = Array.from({ length: 8 }, () => s('text', { class: 'svgm depth-closer', y: Y + 23, 'text-anchor': 'middle' }));
    const kept = s('text', {
      class: 'svgt depth-full',
      x: W / 2,
      y: Y + 46,
      'text-anchor': 'middle',
    });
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
      const i = r.values.reduce((best, v, j) => (Math.abs(v - r.lands[j]) > Math.abs(r.values[best] - r.lands[best]) ? j : best), 0);
      const offset = Math.round(r.ticks[0].code - r.ticks[0].at / r.gap);
      dots.forEach((dot, j) => dot.classList.toggle('shrink-largest', i === j));
      f.say({
        idea: 'The source dots stay put while the new marks change their landings.',
        closer: `Largest move on this ruler: ${num(r.values[i], 3)} → ${num(r.lands[i], 3)}.`,
        full: `${num(r.values[i], 3)} → integer ${r.stored[i]}. Rebuild: (${r.stored[i]} − ${offset}) × ${num(r.gap, 3)} ≈ ${num(r.lands[i], 3)}.`,
      });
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
        h('span', { cls: 'depth-closer' }),
      ),
    );
    const st = h('div.stat');
    const fileStrip = h(
      'div.shrink-file-strip',
      fileParts(bits).map(() => h('i')),
    );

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
        h('div', { cls: 'depth-full' }, h('b', UI.num(tables)), h('span', 'of which tables')),
        h('div', h('b', num(total(32) / all, 1) + '×'), h('span', 'smaller than at 32 bits')),
      );
      const p = sel == null ? null : parts[sel];
      let left = 0;
      parts.forEach((part, i) => {
        const tile = fileStrip.children[i] as HTMLElement;
        tile.style.left = (100 * left) / all + '%';
        tile.style.width = (100 * part.bytes) / all + '%';
        tile.classList.toggle('active', i === sel);
        left += part.bytes;
      });
      f.say({
        idea: `The packed file uses ${UI.num(all)} bytes at ${bits} bits.`,
        closer: p
          ? `${p.name}: ${UI.num(p.bytes)} bytes, ${pct(p.bytes / all)} of the file.`
          : 'Select a part to read its bytes and locate it in the strip.',
        full: `Bytes: ${UI.num(tables)} tables + ${UI.num(parts[0].bytes)} settings + ${UI.num(parts[1].bytes)} dictionary.`,
      });
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<number>(
          [32, 16, 8, 4].map((v) => [v, v + ' bits'] as const),
          bits,
          (v) => {
            bits = v;
            draw();
          },
          { label: 'Bits' },
        ),
        h('div.file', buttons),
      ),
    ]);
    UI.add(f.side, [fileStrip, st]);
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
    const progress = h('progress', { value: 0, max: PLUG.steps, 'aria-label': 'Bypass training progress' });
    const trainCounts = h('b.scientist-value', { cls: 'depth-closer' });
    const shipLoss = h('b.scientist-value', { cls: 'depth-full' });
    const deckline = h('div.shrink-reference', h('b'), h('div', h('i'), h('em')));
    let m = base;
    let steps = 0;
    let loop: Loop | null = null;

    const draw = (): void => {
      const p = m.next(CAT);
      const loss = m === base ? before : m.loss(ship);
      trainCounts.textContent = `${PLUG.rank * (LM.D + LM.V)} trainable weights`;
      shipLoss.textContent = `Ship loss · ${before.toFixed(2)} → ${loss.toFixed(2)}`;
      bars.set(UI.topItems(p, 5, LM.top(p, 1)[0].w));
      progress.value = steps;
      const deck = p[LM.id.deck];
      deckline.style.setProperty('--start', 100 * base.next(CAT)[LM.id.deck] + '%');
      deckline.style.setProperty('--live', 100 * deck + '%');
      deckline.firstElementChild!.textContent = `deck · ${pct(deck)}`;
      f.say({
        idea:
          steps === 0
            ? 'The trainable bypass adds a new path around the frozen output table.'
            : `Bypass trained for ${steps} of ${PLUG.steps} nudges.`,
        closer: `${UI.num(base.n)} base weights stay frozen. ${PLUG.rank * (LM.D + LM.V)} bypass weights can change.`,
        full: `Ship loss: ${before.toFixed(2)} → ${loss.toFixed(2)}. Output scores combine frozen xU with the bypass xAB (and the output bias).`,
      });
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

    UI.add(f.body, [
      h(
        'div.stack',
        h(
          'div.shrink-bypass',
          h('span', 'Input'),
          h('div', h('span', '→ Frozen 4-bit base →'), h('label', '↳ Bypass', progress)),
          h('span', 'Output'),
        ),
        h('div.row', go),
      ),
    ]);
    UI.add(f.side, [deckline, barBox, trainCounts, shipLoss]);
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
    const half = h('b.scientist-value', { cls: 'depth-full' });
    f.side.appendChild(half);

    const draw = (bits: number): void => {
      const gap = (k: LM.PartName): number => quantize(table(k), bits).scale;
      half.textContent = `Largest half-gap · ${(gap(widest) / 2).toFixed(3)}`;
      bars.set(
        keys.map((k) => ({ t: k, p: gap(k), v: gap(k).toFixed(3), cls: k === widest ? 'hot' : '' })),
        { max: quantize(table(widest), 2).scale },
      );
      bars.el.querySelectorAll('.t').forEach((t, i) => (t.innerHTML = names[keys[i]]));
      bars.el.querySelectorAll('.bar-row .v').forEach((v) => {
        v.classList.add('depth-closer');
      });
      bars.el.querySelectorAll('.bar-row').forEach((row, i) => row.classList.toggle('wide-gap', keys[i] === widest));
      f.say({
        idea: 'The bars compare mark spacing on one scale across tables and bit widths.',
        closer: `Largest spacing: ${widest}, ${gap(widest).toFixed(3)}. Smallest: ${narrowest}, ${gap(narrowest).toFixed(3)}.`,
        full: `Half-gap whisker at ${widest}: s/2 = ${gap(widest).toFixed(3)} / 2 ≈ ${(gap(widest) / 2).toFixed(3)}. This bounds rounding error without clipping.`,
      });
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
