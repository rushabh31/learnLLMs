/**
 * Visuals for the lesson "merge" (Merging). All the numbers come from recipe.ts, which the unit test runs too.
 */
import { UI, h, pct, s, set, type Fig, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import { READ, RECIPE, SEEDS, angle, clashes, curve, dare, job, lists, mix, read, slerp, straight, ties } from './recipe';
import type { Model } from '@/model/engine';

const NAMES = ['the sea cat', 'the garden dog'] as const;

/** Train the two specialists a few nudges per frame, or all at once with reduced motion. Carries on where an earlier figure left off. */
function train(host: HTMLElement, o: { each: () => void; done: () => void; left: () => void }): Loop | null {
  const j = job();
  if (!UI.motion()) j.work(Infinity);
  if (j.done) {
    o.done();
    return null;
  }
  o.each();
  const loop = UI.loop(host, () => {
    j.work(10);
    if (j.done) {
      o.done();
      return false;
    }
    o.each();
    return true;
  });
  loop.stopped = o.left;
  return loop;
}

/** The three bar rows of every figure here. Returns a function that shows a model on them. */
function rows(host: HTMLElement): (m: Model) => [number, number, number] {
  const bars = UI.bars(host, { lw: '7.6em' });
  return (m) => {
    const p = read(m);
    bars.set(READ.map((r, i) => ({ t: r.t, p: p[i] })));
    return p;
  };
}

/** A figure that needs the two specialists: it trains them when it appears, and offers a button if the reader left half-way. */
function needs(host: HTMLElement, f: Fig, controls: HTMLElement, ready: () => void): void {
  const go = UI.btn('Train the two specialists', () => start(), 'go');
  const start = (): void => {
    go.hidden = true;
    controls.hidden = false;
    controls.inert = true;
    train(host, {
      each: () => f.say(`First the two specialists have to be trained. Training ${NAMES[job().which]}…`),
      done: () => {
        controls.inert = false;
        ready();
      },
      left: () => {
        go.hidden = false;
        controls.hidden = true;
        f.say('The two specialists are only half trained.');
      },
    });
  };
  f.body.appendChild(go);
  start();
}

export default defineVisuals({
  /* Train the two, then slide from their average to their sum. */
  'merge-mix': (host) => {
    const f = UI.fig(host, { do: 'Train the two specialists, then slide from average to sum', tag: 'real' });
    const barBox = h('div');
    const show = rows(barBox);
    const a = h('progress', { max: RECIPE.steps, 'aria-label': 'Sea cat training', value: 0 });
    const z = h('progress', { max: RECIPE.steps, 'aria-label': 'Garden dog training', value: 0 });
    const route = h(
      'div.merge-route',
      h('strong', 'Base model'),
      h('span', '↙         ↘'),
      h('div', h('label', 'Sea cat', a), h('label', 'Garden dog', z)),
      h('span', '↘         ↙'),
      h('strong', 'Merged model'),
    );
    const progress = (): void => {
      a.value = Math.min(job().nudges, RECIPE.steps);
      z.value = Math.max(0, job().nudges - RECIPE.steps);
    };

    const benchmarks = h('div.scientist-value', { cls: 'depth-closer' });
    const weights = h('div.scientist-value', { cls: 'depth-full' });
    const draw = (w: number): void => {
      const [deck, grass, roof] = show(mix(w));
      const [A, B] = job().models;
      benchmarks.textContent = `Specialists · deck ${pct(read(A)[0])} / grass ${pct(read(B)[1])}`;
      weights.textContent = `Applied edits · ${w.toFixed(2)} each`;
      f.say({
        idea: `At ${pct(w)} strength, deck is ${pct(deck)} and grass is ${pct(grass)}.`,
        closer: `Specialists alone: deck ${pct(read(A)[0])}, grass ${pct(read(B)[1])}. Roof control: ${pct(read(model())[2])} → ${pct(roof)}.`,
        full: `Each merged weight is base + ${w.toFixed(2)} × ΔA + ${w.toFixed(2)} × ΔB.`,
      });
    };
    const slide = UI.slider({
      label: 'How much of each change list',
      min: 0.5,
      max: 1,
      step: 0.05,
      value: 0.5,
      fmt: (v) => Math.round(v * 100) + '%',
      lo: 'the average',
      hi: 'both in full',
      on: draw,
    });
    const input = slide.el.querySelector('input')!;

    const untrained = (): void => {
      input.disabled = true;
      go.disabled = false;
      go.textContent = 'Train the two specialists';
      progress();
      show(model());
      f.say('Both specialists start from this base.');
    };
    const ready = (): void => {
      input.disabled = false;
      go.hidden = true;
      progress();
      UI.trace(route.lastElementChild!);
      draw(slide.value);
    };
    const go = UI.btn(
      'Train the two specialists',
      () => {
        go.disabled = true;
        train(host, {
          each: () => {
            progress();
            go.textContent = `Training ${NAMES[job().which]}…`;
          },
          done: ready,
          left: untrained,
        });
      },
      'go',
    );

    UI.add(f.body, [h('div.stack', route, go, slide.el)]);
    UI.add(f.side, [barBox, benchmarks, weights]);
    untrained();
    if (job().done) ready();
  },

  /* Three ways to combine the same two lists. */
  'merge-clash': (host) => {
    const f = UI.fig(host, { do: 'Pick a way to combine the two lists', tag: 'real' });
    const barBox = h('div');
    const show = rows(barBox);
    const M = model();
    const count = h('b', '…');
    const arrows = h('div.merge-signed');
    type Way = 'add' | 'ties' | 'dare';
    let way: Way = 'add';
    let roll = 0;

    const draw = (): void => {
      again.hidden = way !== 'dare';
      const [a, z] = lists();
      const i = a.reduce(
        (best, v, j) =>
          v * z[j] < 0 && (best < 0 || Math.min(Math.abs(v), Math.abs(z[j])) > Math.min(Math.abs(a[best]), Math.abs(z[best]))) ? j : best,
        -1,
      );
      const m = way === 'add' ? mix(1) : way === 'ties' ? ties() : dare(SEEDS[roll]);
      const [deck, grass] = show(m);
      if (i < 0) return;
      const result = m.w[i] - M.w[i];
      const max = Math.max(Math.abs(a[i]), Math.abs(z[i]), Math.abs(result)) * 1.1;
      const signed = (v: number): string => (v > 0 ? '+' : '') + v.toFixed(3);
      set(
        arrows,
        [a[i], z[i], result].map((v, j) => {
          const arrow = h(v < 0 ? 'i.negative' : v > 0 ? 'i.positive' : 'i.zero', {
            style: { left: 50 + (Math.min(0, v) / max) * 50 + '%', width: (Math.abs(v) / max) * 50 + '%' },
          });
          return h(
            'div.merge-signed-row',
            h('b', ['Sea cat', 'Garden dog', 'Result'][j]),
            h('span', arrow),
            h('b', { cls: 'depth-full' }, signed(v)),
          );
        }),
      );
      UI.trace(arrows.lastElementChild!);
      f.say({
        idea: `One opposing weight edit. Deck ${pct(deck)}, grass ${pct(grass)}.`,
        closer: `At this weight, simple addition gives ${signed(a[i] + z[i])}; this choice gives ${signed(result)}.`,
        full: `Before filtering, weight ${i + 1}: ${signed(a[i])} + (${signed(z[i])}) = ${signed(a[i] + z[i])}.`,
      });
    };
    const again = UI.btn(
      'Roll again',
      () => {
        roll = (roll + 1) % SEEDS.length;
        draw();
      },
      'ghost sm',
    );
    again.hidden = true;
    const controls = h(
      'div.stack',
      h('div.note', { cls: 'depth-closer' }, count, ` of ${UI.num(M.n)} opposing edits`),
      h(
        'div.row',
        UI.chips<Way>(
          [
            ['add', 'Add both'],
            ['ties', 'Trim, then vote'],
            ['dare', 'Drop half'],
          ],
          way,
          (v) => {
            way = v;
            draw();
          },
          { label: 'Combine' },
        ),
        again,
      ),
    );
    f.body.appendChild(controls);
    UI.add(f.side, [arrows, barBox]);
    needs(host, f, controls, () => {
      count.textContent = UI.num(clashes());
      draw();
    });
  },

  /* The curved blend between the two specialists, beside the straight one. */
  'merge-angle': (host) => {
    const f = UI.fig(host, { do: 'Slide between the two specialists along the curve', tag: 'real' });
    const barBox = h('div');
    const show = rows(barBox);
    const chordDot = s('circle', { cy: 48, r: 4, fill: 'var(--card)', stroke: 'var(--ink)' });
    const arcDot = s('circle', { r: 3, fill: 'var(--deep)' });
    const diagram = s(
      'svg',
      { viewBox: '0 0 280 60', width: '100%', role: 'img', 'aria-label': 'Magnified curve above a dashed straight chord' },
      s('path', { d: 'M12 48 Q140 -12 268 48', fill: 'none', stroke: 'var(--deep)', 'stroke-width': 2 }),
      s('path', { d: 'M12 48 H268', stroke: 'var(--ink2)', 'stroke-dasharray': '4 4' }),
      chordDot,
      arcDot,
    );
    const straightKey = h('b.scientist-value', { cls: 'depth-closer' });
    const sineKey = h('b.scientist-value', { cls: 'depth-full' });
    UI.add(f.side, [diagram, barBox, straightKey, sineKey]);
    const deg = h('b', '…');

    const draw = (t: number): void => {
      const [deck, grass] = show(slerp(t));
      const [sd, sg] = read(straight(t));
      const [A, B] = job().models;
      const omega = angle(A, B);
      const [a, z] = curve(t, omega);
      straightKey.textContent = `Chord · deck ${pct(sd)} / grass ${pct(sg)}`;
      sineKey.textContent = `Arc weights · ${a.toFixed(3)}, ${z.toFixed(3)}`;
      const x = 12 + 256 * t;
      chordDot.setAttribute('cx', String(x));
      arcDot.setAttribute('cx', String(x));
      arcDot.setAttribute('cy', String(48 - 120 * t * (1 - t)));
      f.say({
        idea: `Curved blend: deck ${pct(deck)}, grass ${pct(grass)}.`,
        closer: `At the same t the straight blend gives deck ${pct(sd)} and grass ${pct(sg)}.`,
        full: `At ${((omega * 180) / Math.PI).toFixed(1)}°, sine weights are ${a.toFixed(3)} and ${z.toFixed(3)}. Linear weights are ${(1 - t).toFixed(2)} and ${t.toFixed(2)}.`,
      });
    };
    const slide = UI.slider({
      label: 't',
      min: 0,
      max: 1,
      step: 0.1,
      value: 0.5,
      fmt: (v) => v.toFixed(1),
      lo: 'sea cat',
      hi: 'garden dog',
      on: draw,
    });
    const controls = h('div.stack', slide.el, h('div.merge-angle-label', deg, ' angle · magnified arc'));
    f.body.appendChild(controls);
    needs(host, f, controls, () => {
      const [A, B] = job().models;
      deg.textContent = ((angle(A, B) * 180) / Math.PI).toFixed(1) + '°';
      draw(slide.value);
    });
  },
});
