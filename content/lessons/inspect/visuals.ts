/**
 * Visuals for the lesson "inspect" (Looking inside). The real figures read the shipped model through recipe.ts, which
 * the unit test runs too. 'ins-wide' is a drawing.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import * as R from './recipe';

const num = (x: number, places = 2): string => x.toFixed(places).replace('-', '−');

export default defineVisuals({
  /* The 32 switches at the blank. Swap the animal, tap a switch. */
  'ins-switch': (host) => {
    const f = UI.fig(host, { do: 'Swap the animal and find the switch that notices', tag: 'real' });
    const all = Object.fromEntries(R.ANIMALS.map((w) => [w, R.switches(w)])) as Record<R.Animal, number[]>;
    const max = Math.max(...Object.values(all).flat());
    let who: R.Animal = 'cat';
    let sel: number | null = all.cat.indexOf(Math.max(...all.cat));
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '2.6em' });
    const cells = all.cat.map((_, i) =>
      h(
        'button',
        {
          type: 'button',
          onclick: () => {
            sel = i;
            draw();
          },
        },
        h('small', { cls: 'depth-closer' }, i + 1),
        h('i'),
      ),
    );

    let previous: R.Animal = who;
    const currentActivation = h('b.scientist-value', { cls: 'depth-full' });

    const draw = (): void => {
      const now = all[who];
      cells.forEach((c, i) => {
        const v = now[i];
        c.classList.toggle('on', i === sel);
        c.style.setProperty('--activation', (100 * v) / max + '%');
        c.style.setProperty('--previous', (100 * all[previous][i]) / max + '%');
        c.setAttribute('aria-pressed', String(i === sel));
        c.setAttribute('aria-label', `Switch ${i + 1}: ${num(v, 1)} for the ${who} sentence`);
      });
      const k = sel;
      currentActivation.textContent = k == null ? '' : `Unit ${k + 1} · ${num(now[k])}`;
      bars.set(
        R.ANIMALS.map((w) => {
          const v = k == null ? 0 : all[w][k];
          return { t: w, p: v, v: k == null ? '?' : num(v, 1), cls: k != null && w === who ? 'hot' : '' };
        }),
        { max },
      );
      const count = now.filter((v) => v > 0).length;
      const ordered = R.ANIMALS.map((w) => ({ w, v: k == null ? 0 : all[w][k] })).sort((a, b) => b.v - a.v);
      f.say({
        idea:
          k == null
            ? `${count} of 32 switches light up for ${who}. Tap one to follow it.`
            : `Switch ${k + 1} is ${num(now[k], 1)} for ${who}.`,
        closer:
          k == null
            ? 'Swap nouns to compare the new bars to the old height marks.'
            : ordered[0].v === 0
              ? 'This switch is off in all four sentences.'
              : `Largest responses: ${ordered[0].w} ${num(ordered[0].v, 1)}, ${ordered[1].w} ${num(ordered[1].v, 1)}.`,
        full:
          k == null
            ? `At the blank, ${32 - count} activations are zero and ${count} are positive.`
            : `Activation ${k + 1}: ${R.ANIMALS.map((w) => w + ' ' + num(all[w][k])).join(' · ')}.`,
      });
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<R.Animal>(
          R.ANIMALS,
          who,
          (v) => {
            previous = who;
            who = v;
            draw();
          },
          { label: 'Who is sitting' },
        ),
        h('div.cells', { role: 'group', 'aria-label': 'The 32 switches' }, cells),
      ),
    ]);
    f.side.appendChild(h('div', h('div.pad-h', 'The switch you tap, for each animal'), barBox, currentActivation));
    draw();
  },

  /* Erase the "cat, not dog" arrow, or add it, halfway through a real run. */
  'ins-direction': (host) => {
    const f = UI.fig(host, { do: 'Erase the arrow, then add it to the dog', tag: 'real', say: 'right' });
    type Kind = 'none' | 'erase' | 'add';
    let who: R.Animal = 'cat';
    let kind: Kind = 'none';
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '3.6em' });
    const [lo, hi] = [-2.3, 8.5];
    const x = (r: number): number => ((UI.clamp(r, lo, hi) - lo) / (hi - lo)) * 100;
    const dot = h('i.dot');
    const anchor = h('i.dot.original', { cls: 'depth-closer' });
    const reachKey = h('b.scientist-value', { cls: 'depth-full' });
    const connector = h('i.ins-edit-arrow');
    const prompt = h('div');
    const track = h('div.track', { role: 'img' });
    const end = (w: R.Animal): HTMLElement => h('span', { style: { left: x(R.reach(R.inner(R.sentence(w)))) + '%' } }, w);
    UI.add(track, [connector, anchor, dot, end('dog'), h('span', { style: { left: x(R.arrow().middle) + '%' } }, 'Mid'), end('cat')]);
    let glide: Loop | null = null;
    let shown: number | null = null;

    const draw = (): void => {
      const edit: R.Edit = kind === 'add' ? { kind, k: sl.value } : { kind };
      const { p, reach } = R.answer(who, edit);
      const base = R.answer(who, { kind: 'none' });
      reachKey.textContent = `Reach ${num(reach)} · Mid ${num(R.arrow().middle)}`;
      set(prompt, UI.toks(R.sentence(who), { blank: '?' }));
      anchor.style.left = x(base.reach) + '%';
      connector.classList.toggle('reverse', reach < base.reach);
      sl.el.hidden = kind !== 'add';
      bars.set(UI.topItems(p, 4, LM.top(p, 1)[0].w));
      glide?.stop();
      const from = shown ?? reach;
      glide = UI.tween(host, 400, (t) => {
        shown = from + (reach - from) * t;
        dot.style.left = x(shown) + '%';
        connector.style.left = Math.min(x(shown), x(base.reach)) + '%';
        connector.style.width = Math.abs(x(shown) - x(base.reach)) + '%';
      });
      track.setAttribute('aria-label', `The ${who} sentence sits at ${num(reach)} along the arrow from dog to cat`);
      const [first] = LM.top(p, 1);
      f.say({
        idea: `The sentence still says ${who}. The leading answer is ${first.w}.`,
        closer: `Mat: ${pct(base.p[LM.id.mat])} → ${pct(p[LM.id.mat])}. Sofa: ${pct(base.p[LM.id.sofa])} → ${pct(p[LM.id.sofa])}.`,
        full: `Projection ${num(base.reach)} → ${num(reach)}. The mean dog–cat midpoint is ${num(R.arrow().middle)}.`,
      });
    };

    const sl = UI.slider({ label: 'How much', min: 0, max: 1.5, step: 0.25, value: 1, on: () => draw() });
    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<R.Animal>(
          ['cat', 'dog', 'bird'].map((w) => [w as R.Animal, 'the ' + w] as const),
          who,
          (v) => {
            who = v;
            draw();
          },
          { label: 'Sentence' },
        ),
        UI.seg<Kind>(
          [
            ['none', 'No edit'],
            ['erase', 'Erase'],
            ['add', 'Add'],
          ],
          kind,
          (v) => {
            kind = v;
            draw();
          },
          { label: 'Edit the arrow' },
        ),
        sl.el,
      ),
    ]);
    UI.add(f.side, [prompt, track, reachKey, barBox]);
    draw();
  },

  /* A drawing of what a sparse autoencoder is for. No numbers. */
  'ins-wide': (host) => {
    const f = UI.fig(host, { do: 'Unpack the crowded switches into a wider row', tag: 'sketch' });
    const crowded = [
      ['cats', 'boys'],
      ['rugs', 'night'],
      ['sitting', 'soup'],
      ['roofs', 'birthdays'],
    ];
    const lit = new Set(['cats', 'sitting']);
    const wide = ['cats', 'boys', 'trains', 'rugs', 'night', 'music', 'sitting', 'soup', 'rain', 'roofs', 'birthdays', 'Fridays'];
    const box = h('div');
    const cell = (words: string[]): HTMLElement => {
      const on = words.some((w) => lit.has(w));
      return h('div.sw' + (on ? '.lit' : ''), h('span', words.join(', ')), h('small', on ? 'on' : 'off'));
    };
    const draw = (open: boolean): void => {
      const route = open
        ? h(
            'div.ins-feature-rows',
            crowded.map((words, i) =>
              h(
                'div.ins-feature-row',
                h('b', words.join(' / ')),
                s(
                  'svg',
                  { viewBox: '0 0 30 30', width: 30, height: 30, 'aria-hidden': 'true' },
                  s('path', { d: 'M1 15H9L29 4M9 15H29M9 15L29 26', fill: 'none', stroke: 'var(--deep)', 'stroke-width': 1.5 }),
                ),
                h(
                  'div.ins-sparse-names',
                  wide.slice(i * 3, i * 3 + 3).map((w) => h('span', { 'data-active': String(lit.has(w)) }, (lit.has(w) ? '● ' : '○ ') + w)),
                ),
              ),
            ),
          )
        : h('div.grid2', crowded.map(cell));
      set(
        box,
        h('div.pad-h', open ? 'Mixed unit → sparse features' : 'Mixed units'),
        route,
        h('span.scientist-value', { cls: 'depth-closer' }, `2 / ${open ? wide.length : crowded.length} active`),
        h('span.scientist-value', { cls: 'depth-full' }, ' · reconstruction + sparsity'),
      );
      UI.trace(route.querySelector('path') ?? route);
      f.say({
        idea: open
          ? 'Separate branches let “cats” and “sitting” light up on their own.'
          : 'Each lit switch could stand for either of two features.',
        closer: `Two of ${open ? wide.length : crowded.length} switches are active in this drawing.`,
        full: 'A sparse autoencoder learns to reconstruct activations while paying a penalty for activating its features.',
      });
    };
    UI.add(f.body, [
      UI.seg<number>(
        [
          [0, 'As the model has it'],
          [1, 'Unpacked'],
        ],
        0,
        (v) => draw(v === 1),
        { wrap: true, label: 'View' },
      ),
    ]);
    f.side.appendChild(box);
    draw(false);
  },

  /* Set a sentence's reach along the arrow by hand and follow three words. */
  'ins-steer': (host) => {
    const f = UI.fig(host, { do: 'Slide a sentence along the arrow', tag: 'real' });
    type Who = 'dog' | 'bird' | 'boy';
    const words: Record<Who, readonly string[]> = {
      dog: ['mat', 'rug', 'sofa'],
      bird: ['roof', 'chair', 'grass'],
      boy: ['chair', 'floor', 'sofa'],
    };
    const dash = ['', '7 4', '2 3'];
    let who: Who = 'dog';
    const { min, max, step } = R.REACH;
    const xs = Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
    const sweeps = new Map<Who, number[][]>();
    const sweep = (w: Who): number[][] => {
      let v = sweeps.get(w);
      if (!v) sweeps.set(w, (v = xs.map((to) => R.answer(w, { kind: 'move', to }).p)));
      return v;
    };
    const c = UI.chart({
      w: 320,
      h: 150,
      x: [min, max],
      y: [0, 1],
      yt: [0, 0.5, 1],
      yf: (t) => t * 100 + '%',
      // where the dog and the cat sit on their own
      xt: [R.reach(R.inner(R.sentence('dog'))), 0, R.reach(R.inner(R.sentence('cat'))), 4],
      xf: (t) => (t === 0 || t === 4 ? String(t) : t < 0 ? 'dog' : 'cat'),
      label: 'The chance of three words against how far the sentence reaches along the arrow',
    });
    const legend = h('div.legend');
    const delta = h('b.scientist-value', { cls: 'depth-full' });

    let atHome = true;
    const draw = (): void => {
      const origin = R.answer(who, { kind: 'none' });
      const at = atHome ? origin.reach : sl.value;
      delta.textContent = `Edit · ${num(at - origin.reach)}`;
      const ps = atHome ? origin.p : R.answer(who, { kind: 'move', to: at }).p;
      c.clear();
      for (const w of ['dog', 'cat'] as const) {
        const r = R.reach(R.inner(R.sentence(w)));
        c.g.appendChild(s('line', { x1: c.sx(r), x2: c.sx(r), y1: c.sy(0), y2: c.sy(1), stroke: 'var(--line)', 'stroke-width': 1.5 }));
      }
      c.g.appendChild(
        s('line', { x1: c.sx(at), x2: c.sx(at), y1: c.sy(0), y2: c.sy(1), stroke: 'var(--ink2)', 'stroke-dasharray': '3 3' }),
      );
      words[who].forEach((word, k) => {
        const line = c.line(xs.map((x, i) => [x, sweep(who)[i][LM.id[word]]] as const));
        line.setAttribute('style', `stroke: var(--deep); stroke-width: 2; fill: none; stroke-dasharray: ${dash[k]}`);
        c.dot(at, ps[LM.id[word]], 4.5);
      });
      set(
        legend,
        words[who].map((word, k) =>
          h(
            'span',
            s(
              'svg',
              { viewBox: '0 0 26 6', width: 26, height: 6, 'aria-hidden': 'true' },
              s('line', { x1: 0, x2: 26, y1: 3, y2: 3, stroke: 'var(--deep)', 'stroke-width': 2, 'stroke-dasharray': dash[k] || null }),
            ),
            word,
            h('b', { cls: 'depth-closer' }, pct(ps[LM.id[word]])),
          ),
        ),
      );
      const [first] = LM.top(ps, 1);

      f.say({
        idea: `The leading answer at this cursor is ${first.w}: ${pct(first.p)}.`,
        closer: `The ${who} starts at ${num(origin.reach)}. Each stroke follows a different ending.`,
        full: `Reach edit: ${num(at)} − (${num(origin.reach)}) = ${num(at - origin.reach)} along the unit direction.`,
      });
    };

    const home = (w: Who): number => Math.round(R.reach(R.inner(R.sentence(w))) * 100) / 100;
    const sl = UI.slider({
      label: 'Reach along the arrow',
      min,
      max,
      step: 0.01,
      value: home(who),
      fmt: (v) => num(atHome ? R.answer(who, { kind: 'none' }).reach : v),
      on: () => {
        atHome = false;
        draw();
      },
    });
    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<Who>(
          ['dog', 'bird', 'boy'].map((w) => [w as Who, 'the ' + w] as const),
          who,
          (v) => {
            who = v;
            atHome = true;
            sl.set(home(v));
            draw();
          },
          { label: 'Sentence' },
        ),
        sl.el,
      ),
    ]);
    f.side.appendChild(h('div', c.el, legend, delta));
    draw();
  },
});
