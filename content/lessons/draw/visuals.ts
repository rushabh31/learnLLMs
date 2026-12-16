/**
 * Visuals for the lesson "draw" (Making pictures). All the numbers come from recipe.ts, which the unit test runs too.
 */
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import * as D from './recipe';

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
    const st = h('div.draw-chance');
    let seed: number = D.SEED;
    let eps = D.noise(seed);

    const draw = (): void => {
      const share = sl.value / 100;
      const a = Math.sqrt(1 - share * share);
      const x = D.mix(D.CAT, eps, a, share);
      const n = D.right(x, D.CAT);
      g.set(x, `256 dots: the cat with ${sl.value}% noise. ${n} dots are still on the right side.`);
      set(
        st,
        h('b', n + ' / 256 match'),
        h('meter', { min: 0, max: 256, value: n, 'aria-label': 'Dots matching the original' }),
        h('small', { cls: 'depth-closer' }, '↑ Chance: 128'),
      );
      reroll.disabled = share === 0;
      f.say({
        idea:
          share === 0
            ? 'The original cat is made of 256 ink and paper dots.'
            : 'Each dot blends its own noise value, held fixed until New noise.',
        closer: `${n} of 256 dots still agree with the cat. Random signs would average 128.`,
        full: `Top-left dot: ${a.toFixed(2)} × (−1) + ${share.toFixed(2)} × ${eps[0].toFixed(2)} = ${x[0].toFixed(2)} before display clipping.`,
      });
    };

    const reroll = UI.btn(
      'New noise',
      () => {
        eps = D.noise(++seed);
        draw();
        UI.trace(g.el);
      },
      'ghost sm',
    );
    const sl = UI.slider({ label: 'Noise', min: 0, max: 100, step: 10, value: 0, fmt: (v) => v + '%', on: draw });
    UI.add(f.body, [h('div.stack', g.el, sl.el, reroll)]);
    f.side.appendChild(st);
    draw();
  },

  /* Start from pure noise and clean it, one step per press. */
  'draw-clean': (host) => {
    const f = UI.fig(host, { do: 'Clean the noise one step at a time', tag: 'Real maths', say: 'right' });
    const coefficient = h('span.scientist-value', { cls: 'depth-full' });
    const noisy = grid();
    const clean = grid();
    const barBox = h('div.draw-odds');
    const odds = h('div.draw-odds-track', h('i'));
    const oddsLabel = h('div.draw-odds-label');
    set(barBox, oddsLabel, odds);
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
      fade = UI.tween(host, 300, (t) => {
        const blend = (p: number[], q: number[]): number[] => p.map((v, i) => v + (q[i] - v) * t);
        noisy.set(blend(from.x, to.x), `The noisy square after ${at} of ${D.STEPS} steps`);
        clean.set(blend(from.guess, to.guess), `The model’s guess after ${at} of ${D.STEPS} steps, closest to ${lead}`);
      });
      odds.style.setProperty('--split', 100 * to.w[0] + '%');
      set(
        oddsLabel,
        h('b', 'Cat', h('span', { cls: 'depth-closer' }, ' ' + pct(to.w[0]))),
        h('b', 'Boat', h('span', { cls: 'depth-closer' }, ' ' + pct(to.w[1]))),
      );
      coefficient.textContent = at === D.STEPS ? 'Picture coefficient · 1' : `Next a · ${D.STAGES[at + 1]}`;
      marks.forEach((m, i) => m.classList.toggle('on', i < at));
      go.disabled = at === D.STEPS;
      say();
    };

    const say = (): void => {
      const [cat, boat] = frames[at].w;
      const winner = cat >= boat ? 'cat' : 'boat';
      const prior = D.PRIORS[prompt];
      const priorWins = prompt === 'cat' ? D.catsOf(prompt) : D.RUNS - D.catsOf(prompt);
      f.say({
        idea:
          at === D.STEPS
            ? `This noise became a ${D.became(frames[at].x)}.`
            : `Step ${at} of ${D.STEPS}. The clean guess blends two stored templates.`,
        closer:
          prompt === 'none'
            ? `This guess leans ${winner} (${pct(Math.max(cat, boat))}).`
            : `Across ${D.RUNS} seeds, ${priorWins} finished closest to a ${prompt} with this prompt.`,
        full: `Cat/boat prior: ${pct(prior[0])} / ${pct(prior[1])}. ${at < D.STEPS ? `Next mix raises the picture coefficient from ${D.STAGES[at]} to ${D.STAGES[at + 1]}.` : 'Final picture coefficient: 1. The noise term is zero.'}`,
      });
    };

    const restart = (): void => {
      frames = D.run(seed, prompt);
      at = 0;
      paint(frames[0]);
    };

    const go = UI.btn(
      'Clean one step',
      () => {
        if (at < D.STEPS) {
          paint(frames[at++]);
          UI.trace(noisy.el);
        }
      },
      'go sm',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        h('div.two', h('figure', noisy.el, h('figcaption', 'Current square')), h('figure', clean.el, h('figcaption', 'Clean guess'))),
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
    UI.add(f.side, [barBox, coefficient]);
    paint(frames[0]);
  },

  /* The same noisy cat at a chosen picture share: the two leftovers and the two weights. */
  'draw-weights': (host) => {
    const f = UI.fig(host, { do: 'Slide the picture share and watch it make up its mind', tag: 'Real maths', say: 'right' });
    const g = grid();
    const eps = D.noise(D.SEED);
    const cat = grid();
    const boat = grid();
    cat.set(D.CAT, 'Cat template');
    boat.set(D.BOAT, 'Boat template');
    const left = h('div.draw-templates');
    const strip = h('div.draw-odds-track', h('i'));
    const ratio = h('b.scientist-value', { cls: 'depth-full' });

    const draw = (i: number): void => {
      const a = D.SHARES[i];
      const x = D.mix(D.CAT, eps, a);
      const d = D.leftovers(x, a);
      const w = D.weigh(x, a);
      g.set(x, `A noisy cat with a picture share of ${a}`);
      set(
        left,
        h('div', cat.el, h('b', 'Cat', h('span', { cls: 'depth-closer' }, ` · d ${d[0].toFixed(1)}`))),
        h('div', boat.el, h('b', 'Boat', h('span', { cls: 'depth-closer' }, ` · d ${d[1].toFixed(1)}`))),
      );
      ratio.textContent = `Boat / cat · ${Math.exp(d[0] - d[1]).toPrecision(2)}`;
      strip.style.setProperty('--split', 100 * w[0] + '%');
      f.say({
        idea: `The cat template gets ${pct(w[0])} of the guess.`,
        closer: `The distances differ by ${Math.abs(d[1] - d[0]).toFixed(1)}. The smaller distance gets more weight.`,
        full: `At a = ${a}, boat/cat weight = exp(${(d[0] - d[1]).toFixed(2)}) = ${Math.exp(d[0] - d[1]).toPrecision(3)} with equal priors.`,
      });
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
    f.side.appendChild(h('div.stack', left, strip, ratio));
    draw(0);
  },
});
