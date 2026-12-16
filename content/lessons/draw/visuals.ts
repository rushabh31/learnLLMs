/**
 * Visuals for the lesson "draw" (Making pictures). All the numbers come from recipe.ts, which the unit test runs too.
 */
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import * as D from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';

/** A square of 256 dots. A dot's value runs from paper (−1) to full ink (+1). */
function grid(): { el: SVGSVGElement; set(x: readonly number[], label: string): void } {
  const cells = Array.from({ length: D.N }, (_, i) =>
    s('rect', { x: (i % 16) + 0.06, y: Math.floor(i / 16) + 0.06, width: 0.88, height: 0.88, rx: 0.2, fill: 'var(--ink)' }),
  );
  const el = s('svg', { class: 'dots', viewBox: '-0.5 -0.5 17 17', role: 'img' }, cells);
  return {
    el,
    set(x, label) {
      cells.forEach((c, i) => c.setAttribute('fill-opacity', ((UI.clamp(x[i], -1, 1) + 1) / 2).toFixed(2)));
      el.setAttribute('aria-label', label);
    },
  };
}

export default defineVisuals({
  /* Bury the cat in noise with a slider. */
  'draw-noise': (host) => {
    const f = UI.fig(host, { do: 'Add noise until the cat is gone', tag: 'Real maths', say: 'right' });
    const g = grid();
    const st = h('div.stat');
    let seed: number = D.SEED;
    let eps = D.noise(seed);

    const draw = (): void => {
      const share = sl.value / 100;
      const a = Math.sqrt(1 - share * share);
      const x = D.mix(D.CAT, eps, a, share);
      const n = D.right(x, D.CAT);
      g.set(x, `256 dots: the cat with ${sl.value}% noise. ${n} dots are still on the right side.`);
      set(st, h('div', h('b', pct(a)), h('span', 'picture left')), h('div', h('b', n), h('span', 'of 256 dots still on the right side')));
      f.say(
        sl.value === 0
          ? 'The cat, 256 dots, no noise.'
          : sl.value < 30
            ? `A little noise. ${b(n)} of 256 dots are still on the right side, ink where the cat has ink and paper where it has paper.`
            : sl.value <= 70
              ? `${b(n)} of 256 dots are still on the right side. Can you still see it?`
              : sl.value < 100
                ? `Only ${b(n)} of 256 are right, where chance alone would give about 128. You might still find the ears if you knew to look.`
                : 'Pure noise. Nothing of the cat is left: a square with no picture in it looks exactly like this. Remember it. We will start from here.',
      );
    };

    const sl = UI.slider({ label: 'Noise', min: 0, max: 100, step: 10, value: 0, fmt: (v) => v + '%', on: draw });
    UI.add(f.body, [
      h(
        'div.stack',
        g.el,
        sl.el,
        h(
          'div.row',
          UI.btn(
            'New noise',
            () => {
              eps = D.noise(++seed);
              draw();
            },
            'ghost sm',
          ),
        ),
      ),
    ]);
    f.side.appendChild(st);
    draw();
  },

  /* Start from pure noise and clean it, one step per press. */
  'draw-clean': (host) => {
    const f = UI.fig(host, { do: 'Clean the noise one step at a time', tag: 'Real maths', say: 'right' });
    const noisy = grid();
    const clean = grid();
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '2.6em' });
    const marks = Array.from({ length: D.STEPS }, () => h('i'));
    const pips = h('div.pips', { 'aria-hidden': 'true' }, marks);
    let seed: number = D.SEED;
    let prompt: D.Prompt = 'none';
    let frames = D.run(seed, prompt);
    let at = 0;
    let fade: Loop | null = null;

    const paint = (from: D.Frame): void => {
      const to = frames[at];
      const lead = to.w[0] >= to.w[1] ? 'a cat' : 'a boat';
      fade?.stop();
      fade = UI.tween(host, 200, (t) => {
        const blend = (p: number[], q: number[]): number[] => p.map((v, i) => v + (q[i] - v) * t);
        noisy.set(blend(from.x, to.x), `The noisy square after ${at} of ${D.STEPS} steps`);
        clean.set(blend(from.guess, to.guess), `The model’s guess after ${at} of ${D.STEPS} steps, closest to ${lead}`);
      });
      bars.set([
        { t: 'cat', p: to.w[0], cls: at > 0 && to.w[0] > to.w[1] ? 'hot' : '' },
        { t: 'boat', p: to.w[1], cls: at > 0 && to.w[1] > to.w[0] ? 'hot' : '' },
      ]);
      marks.forEach((m, i) => m.classList.toggle('on', i < at));
      go.disabled = at === D.STEPS;
      say();
    };

    const say = (): void => {
      const w = frames[at].w;
      const top = w[0] >= w[1] ? 'cat' : 'boat';
      const share = pct(Math.max(...w));
      if (at === D.STEPS) {
        const end = D.became(frames[at].x);
        f.say(
          seed === D.SEED && prompt === 'none'
            ? `A clean cat, every one of 256 dots right. No picture was copied in: it grew out of the noise. Press ${b('New noise')}: other noise, perhaps another picture.`
            : `This noise became a ${b(end)}. Same model, same steps. The starting noise is the dice.`,
        );
      } else if (prompt !== 'none') {
        const cats = D.catsOf(prompt);
        const n = prompt === 'cat' ? cats : D.RUNS - cats;
        const none = prompt === 'cat' ? D.catsOf('none') : D.RUNS - D.catsOf('none');
        f.say(
          `The prompt “a ${prompt}” is a head start. Of ${D.RUNS} different noises, ${b(n)} become ${prompt}s with it, and ${b(none)} with no prompt. Step ${at} of ${D.STEPS}: ${top} ${b(share)}.`,
        );
      } else if (at === 0) {
        f.say(`Pure noise. The model’s guess is a blur: ${b(pct(w[0]))} cat and ${b(pct(w[1]))} boat. It has nothing to go on.`);
      } else if (Math.max(...w) < 0.9) {
        f.say(`After ${b(at)} ${at === 1 ? 'step' : 'steps'}: ${top} ${b(share)}. The guess is still a mix, leaning a little.`);
      } else {
        f.say(
          `After ${b(at)} steps it has tipped: ${b(share)} ${top}. Tiny accidents in the starting noise leaned it this way, and each step makes the lean stronger.`,
        );
      }
    };

    const restart = (): void => {
      frames = D.run(seed, prompt);
      at = 0;
      paint(frames[0]);
    };

    const go = UI.btn(
      'Clean one step',
      () => {
        if (at < D.STEPS) paint(frames[at++]);
      },
      'go sm',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        h(
          'div.two',
          h('figure', noisy.el, h('figcaption', 'the noisy square')),
          h('figure', clean.el, h('figcaption', 'the model’s guess')),
        ),
        pips,
        h(
          'div.row',
          go,
          UI.btn(
            'New noise',
            () => {
              seed++;
              restart();
            },
            'ghost sm',
          ),
        ),
        UI.seg<D.Prompt>(
          [
            ['none', 'No prompt'],
            ['cat', 'A cat'],
            ['boat', 'A boat'],
          ],
          prompt,
          (v) => {
            prompt = v;
            restart();
          },
          { label: 'Prompt' },
        ),
      ),
    ]);
    f.side.appendChild(barBox);
    paint(frames[0]);
  },

  /* The same noisy cat at a chosen picture share: the two leftovers and the two weights. */
  'draw-weights': (host) => {
    const f = UI.fig(host, { do: 'Slide the picture share and watch it make up its mind', tag: 'Real maths', say: 'right' });
    const g = grid();
    const eps = D.noise(D.SEED);
    const left = h('div.stat');
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '2.6em' });

    const draw = (i: number): void => {
      const a = D.SHARES[i];
      const x = D.mix(D.CAT, eps, a);
      const d = D.leftovers(x, a);
      const w = D.weigh(x, a);
      g.set(x, `A noisy cat with a picture share of ${a}`);
      set(
        left,
        h('div', h('b', d[0].toFixed(1)), h('span', 'leftover if it is the cat')),
        h('div', h('b', d[1].toFixed(1)), h('span', 'leftover if it is the boat')),
      );
      bars.set([
        { t: 'cat', p: w[0], cls: w[0] > w[1] ? 'hot' : '' },
        { t: 'boat', p: w[1], cls: w[1] > w[0] ? 'hot' : '' },
      ]);
      const gap = Math.abs(d[1] - d[0]).toFixed(1);
      f.say(
        Math.max(...w) < 0.9
          ? `At a = ${b(a)} the two leftovers differ by ${b(gap)}. Too close to call: cat ${b(pct(w[0]))}.`
          : `At a = ${b(a)} they differ by ${b(gap)}. The softmax turns that into ${b(pct(w[0]))} cat.`,
      );
    };

    const sl = UI.slider({
      label: 'Picture share a',
      min: 0,
      max: D.SHARES.length - 1,
      step: 1,
      value: 0,
      fmt: (i) => D.SHARES[i],
      on: draw,
    });
    UI.add(f.body, [h('div.stack', g.el, sl.el)]);
    f.side.appendChild(h('div.stack', left, barBox));
    draw(0);
  },
});
