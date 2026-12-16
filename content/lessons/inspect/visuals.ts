/**
 * Visuals for the lesson "inspect" (Looking inside). The real figures read the shipped model through recipe.ts, which
 * the unit test runs too. 'ins-wide' is a drawing.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import * as R from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';
/** A number with a real minus sign. */
const num = (x: number, places = 2): string => x.toFixed(places).replace('-', '−');
const two = (p: number[]): string => {
  const [a, z] = LM.top(p, 2);
  return `${a.w} ${b(pct(a.p))}, ${z.w} ${b(pct(z.p))}`;
};

export default defineVisuals({
  /* The 32 switches at the blank. Swap the animal, tap a switch. */
  'ins-switch': (host) => {
    const f = UI.fig(host, { do: 'Swap the animal and find the switch that notices', tag: 'real' });
    const all = Object.fromEntries(R.ANIMALS.map((w) => [w, R.switches(w)])) as Record<R.Animal, number[]>;
    const max = Math.max(...Object.values(all).flat());
    let who: R.Animal = 'cat';
    let sel: number | null = null;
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
        h('small', i + 1),
        h('b'),
        h('i'),
      ),
    );

    /** The switch that is strongest in `a` among those off in `z`, or −1. */
    const only = (a: number[], z: number[]): number =>
      a.reduce((best, v, i) => (v > 0 && z[i] === 0 && (best < 0 || v > a[best]) ? i : best), -1);

    const draw = (): void => {
      const now = all[who];
      cells.forEach((c, i) => {
        const v = now[i];
        c.classList.toggle('on', i === sel);
        c.children[1].textContent = v > 0.5 ? num(v, 1) : '';
        (c.children[2] as HTMLElement).style.width = ((v / max) * 100).toFixed(0) + '%';
        c.setAttribute('aria-pressed', String(i === sel));
        c.setAttribute('aria-label', `Switch ${i + 1}: ${num(v, 1)} for the ${who} sentence`);
      });
      const k = sel;
      bars.set(
        R.ANIMALS.map((w) => {
          const v = k == null ? 0 : all[w][k];
          return { t: w, p: v, v: k == null ? '?' : num(v, 1), cls: k != null && w === who ? 'hot' : '' };
        }),
        { max },
      );
      const count = now.filter((v) => v > 0).length;
      if (k == null) {
        if (who === 'cat')
          return f.say(`${b(count)} of 32 switches are on for the cat sentence. Swap the animal and see which ones change.`);
        const dark = only(all.cat, now);
        const lit = only(now, all.cat);
        return f.say(
          `${b(count)} of 32 switches are on for the ${who}. Switch ${b(dark + 1)} went dark and switch ${b(lit + 1)} lit up. Tap them.`,
        );
      }
      const vals = R.ANIMALS.map((w) => ({ w, v: all[w][k] }));
      const big = vals.filter((x) => x.v >= 1);
      const top = Math.max(...vals.map((x) => x.v));
      f.say(
        top === 0
          ? `Switch ${b(k + 1)} is off for all four. It is waiting for some other kind of sentence.`
          : big.length === 0
            ? `Switch ${b(k + 1)} only flickers for these four. Its largest value here is ${b(num(top, 1))}.`
            : big.length === 1
              ? `Switch ${b(k + 1)}: ${b(num(top, 1))} for ${big[0].w}, and next to nothing for the other three. Nobody told the model to keep a ${big[0].w} switch. Training made one.`
              : `Switch ${b(k + 1)} is on for ${big.map((x) => `${x.w} (${b(num(x.v, 1))})`).join(' and ')}. Not every switch means one thing. Hold that thought.`,
      );
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<R.Animal>(
          R.ANIMALS,
          who,
          (v) => {
            who = v;
            sel = null;
            draw();
          },
          { label: 'Who is sitting' },
        ),
        h('div.cells', { role: 'group', 'aria-label': 'The 32 switches' }, cells),
      ),
    ]);
    f.side.appendChild(h('div', h('div.pad-h', 'The switch you tap, for each animal'), barBox));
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
    const [lo, hi] = [-3, 5];
    const x = (r: number): number => ((UI.clamp(r, lo, hi) - lo) / (hi - lo)) * 100;
    const dot = h('i.dot');
    const track = h('div.track', { role: 'img' });
    const end = (w: R.Animal): HTMLElement => h('span', { style: { left: x(R.reach(R.inner(R.sentence(w)))) + '%' } }, w);
    UI.add(track, [dot, end('dog'), end('cat')]);
    let glide: Loop | null = null;
    let shown: number | null = null;

    const draw = (): void => {
      const edit: R.Edit = kind === 'add' ? { kind, k: sl.value } : { kind };
      const { p, reach } = R.answer(who, edit);
      sl.el.hidden = kind !== 'add';
      bars.set(UI.topItems(p, 5, LM.top(p, 1)[0].w));
      glide?.stop();
      const from = shown ?? reach;
      glide = UI.tween(host, 400, (t) => {
        shown = from + (reach - from) * t;
        dot.style.left = x(shown) + '%';
      });
      track.setAttribute('aria-label', `The ${who} sentence sits at ${num(reach)} along the arrow from dog to cat`);
      const k = sl.value;
      f.say(
        kind === 'none'
          ? `The model’s own answer for the ${who}: ${two(p)}. Along the cat-or-dog arrow it sits at ${b(num(reach))}.`
          : kind === 'erase'
            ? who === 'cat'
              ? `With the arrow erased: ${two(p)}. Sofa has gone. It kept “something sat”, and lost “and it was a cat”.`
              : who === 'dog'
                ? `The dog, same erasure: ${two(p)}. The same answer as the cat. What told the two apart lay along this one direction.`
                : `The bird barely moves: ${two(p)}. It already sat near the middle of this arrow, so there was almost nothing to erase.`
            : who === 'dog' && k === 1
              ? `The sentence says dog. The answer is ${two(p)}: the cat’s answer. Nothing was retrained. One arrow was added halfway through.`
              : who === 'dog' && k === 0.5
                ? `Half the arrow: ${two(p)}. Neither cat nor dog.`
                : who === 'dog' && k > 1
                  ? `Past the cat: sofa is up to ${b(pct(p[LM.id.sofa]))}. More cat than a cat.`
                  : `The ${who}, with ${b(k)} × the arrow added: ${two(p)}. It now sits at ${b(num(reach))}.`,
      );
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
        track,
        sl.el,
      ),
    ]);
    f.side.appendChild(barBox);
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
      set(
        box,
        h('div.pad-h', open ? 'Twelve switches in a wider layer' : 'Four switches in the model, for “the cat sat on the”'),
        open
          ? h(
              'div.grid3',
              wide.map((w) => cell([w])),
            )
          : h('div.grid2', crowded.map(cell)),
      );
      f.say(
        open
          ? 'The same information, re-described by a wider layer trained to keep almost everything off. Now each switch means one thing, and <b>two</b> are on. A drawing of the idea, not our model.'
          : 'Four switches, each answering to more than one thing. Two are on. Is this about a cat, or a boy? About sitting, or soup? Reading them tells you little.',
      );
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

    const draw = (): void => {
      const at = sl.value;
      const ps = sweep(who)[Math.round((at - min) / step)];
      c.clear();
      for (const w of ['dog', 'cat'] as const) {
        const r = R.reach(R.inner(R.sentence(w)));
        c.g.appendChild(s('line', { x1: c.sx(r), x2: c.sx(r), y1: c.sy(0), y2: c.sy(1), stroke: 'var(--line)', 'stroke-width': 1.5 }));
      }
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
            `${word} ${pct(ps[LM.id[word]])}`,
          ),
        ),
      );
      const [first] = LM.top(ps, 1);
      f.say(
        `At a reach of ${b(num(at))} the model says ${b(`${first.w} ${pct(first.p)}`)}. ` +
          (at > 3 || at < -1.75
            ? 'No sentence in our library puts it this far out, and its answers here do not mean much.'
            : `The dog sits at ${num(R.reach(R.inner(R.sentence('dog'))))} on its own, the cat at ${num(R.reach(R.inner(R.sentence('cat'))))}.`),
      );
    };

    const home = (w: Who): number => Math.round(R.reach(R.inner(R.sentence(w))) / step) * step;
    const sl = UI.slider({ label: 'Reach along the arrow', min, max, step, value: home(who), fmt: (v) => num(v), on: () => draw() });
    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<Who>(
          ['dog', 'bird', 'boy'].map((w) => [w as Who, 'the ' + w] as const),
          who,
          (v) => {
            who = v;
            sl.set(home(v));
            draw();
          },
          { label: 'Sentence' },
        ),
        sl.el,
      ),
    ]);
    f.side.appendChild(h('div', c.el, legend));
    draw();
  },
});
