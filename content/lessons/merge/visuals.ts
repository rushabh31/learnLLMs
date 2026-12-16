/**
 * Visuals for the lesson "merge" (Merging). All the numbers come from recipe.ts, which the unit test runs too.
 */
import { UI, h, pct, type Fig, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';
import './figures.css';
import { READ, SEEDS, angle, clashes, dare, job, mix, read, slerp, straight, ties } from './recipe';
import type { Model } from '@/model/engine';

/** A chance in bold, safe for innerHTML: pct can return "<1%". */
const b = (x: string | number): string => '<b>' + String(x).replace('<', '&lt;') + '</b>';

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
    const note = h('p.note');

    const draw = (w: number): void => {
      const [deck, grass, roof] = show(mix(w));
      const d = b(pct(deck)),
        g = b(pct(grass));
      f.say(
        w === 0.5
          ? `The plain average of the two models. Deck ${d}, grass ${g}. Half a change list is not enough to put the cat on the deck.`
          : w === 1
            ? `Both change lists in full. Deck ${d}, grass ${g}, and the bird is still on the roof (${b(pct(roof))}, was ${pct(read(model())[2])}). One model, two skills, no more training.`
            : `Each list at ${b(Math.round(w * 100) + '%')} strength. Deck ${d}, grass ${g}. The cat’s new habit only shows near full strength.`,
      );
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
      note.textContent = 'These are the chances before any training.';
      const [deck, grass] = show(model());
      f.say(`The base model says deck ${b(pct(deck))} and grass ${b(pct(grass))}. Two copies are about to learn one thing each.`);
    };
    const ready = (): void => {
      input.disabled = false;
      go.hidden = true;
      const [A, B] = job().models;
      note.textContent = `Specialists alone: deck ${pct(read(A)[0])}, grass ${pct(read(B)[1])}.`;
      draw(slide.value);
    };
    const go = UI.btn(
      'Train the two specialists',
      () => {
        go.disabled = true;
        train(host, {
          each: () => {
            go.textContent = `Training ${NAMES[job().which]}…`;
          },
          done: ready,
          left: untrained,
        });
      },
      'go',
    );

    UI.add(f.body, [h('div.stack', go, slide.el)]);
    UI.add(f.side, [barBox, note]);
    untrained();
    if (job().done) ready();
  },

  /* Three ways to combine the same two lists. */
  'merge-clash': (host) => {
    const f = UI.fig(host, { do: 'Pick a way to combine the two lists', tag: 'real' });
    const show = rows(f.side);
    const M = model();
    const count = h('b', '…');
    type Way = 'add' | 'ties' | 'dare';
    let way: Way = 'add';
    let roll = 0;

    const draw = (): void => {
      again.hidden = way !== 'dare';
      if (way === 'dare') {
        const [deck, grass] = show(dare(SEEDS[roll]));
        const all = SEEDS.map((s) => read(dare(s))[0]);
        f.say(
          `Half of each list thrown away, the rest doubled. Roll ${roll + 1} of ${SEEDS.length}: deck ${b(pct(deck))}, grass ${b(pct(grass))}. Over the rolls deck runs from ${b(pct(Math.min(...all)))} to ${b(pct(Math.max(...all)))}: luck decides.`,
        );
        return;
      }
      const [deck, grass] = show(way === 'add' ? mix(1) : ties());
      f.say(
        way === 'add'
          ? `Every change applied, clashes and all. Deck ${b(pct(deck))}, grass ${b(pct(grass))}.`
          : `Keep the largest half of each list. A clash goes to the bigger side. Where both agree, take their average. Deck ${b(pct(deck))}, grass ${b(pct(grass))}: worse. An average is half strength again.`,
      );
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
      h('div.stat', h('div', count, h('span', `of ${UI.num(M.n)} numbers: the two lists pull opposite ways`))),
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
    const note = h('p.note');
    UI.add(f.side, [barBox, note]);
    const deg = h('b', '…');

    const draw = (t: number): void => {
      const [deck, grass] = show(slerp(t));
      const [sd, sg] = read(straight(t));
      note.textContent = `Straight line, same t: deck ${pct(sd)}, grass ${pct(sg)}.`;
      const [A, B] = job().models;
      f.say(
        t === 0 || t === 1
          ? `At t = ${b(t)} this is ${NAMES[t]} itself: deck ${b(pct(deck))}, grass ${b(pct(grass))}.`
          : `At t = ${b(t.toFixed(1))} along the curve: deck ${b(pct(deck))}, grass ${b(pct(grass))}. At ${b(((angle(A, B) * 180) / Math.PI).toFixed(1) + '°')} apart, the curve and the straight line are almost the same path.`,
      );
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
    const controls = h('div.stack', slide.el, h('div.stat', h('div', deg, h('span', 'angle between the two specialists'))));
    f.body.appendChild(controls);
    needs(host, f, controls, () => {
      const [A, B] = job().models;
      deg.textContent = ((angle(A, B) * 180) / Math.PI).toFixed(1) + '°';
      draw(slide.value);
    });
  },
});
