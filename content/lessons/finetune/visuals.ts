/**
 * Visuals for the lesson "finetune" (fine-tuning): ft, lora.
 * The training here is real: the pretrained 3,643-number transformer is fine-tuned in the browser.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';

type Mode = 'full' | 'lora' | 'mix';

interface Method {
  label: string;
  /** how many numbers this method trains */
  trained: number;
}

const METHODS: Record<Mode, Method> = {
  full: { label: 'Train every number', trained: 3643 },
  lora: { label: 'Add a small plug-in', trained: 118 },
  mix: { label: 'Mix in old stories', trained: 3643 },
};

const MODES: readonly Mode[] = ['full', 'lora', 'mix'];

export default defineVisuals({
  /* Fine-tune the pretrained model on ship stories, three ways, and watch what it forgets. */
  ft: (host) => {
    const f = UI.fig(host, { do: 'Fine-tune the pretrained model on ship stories', tag: 'real', wide: true });
    const base = model();
    const ship = LM.shipLibrary();
    const lib = LM.library();
    const STEPS = 150;
    let mode: Mode = 'full';
    let m: LM.Model;
    let tr: LM.Trainer | null;
    let loop: Loop | null = null;
    let plugged = true;
    const bx = h('div');
    const bars = UI.bars(bx, { lw: '8.6em' });
    const st = h('div.stat');
    const plug = h('div.mt', { hidden: true });
    const go = UI.btn('Fine-tune', () => run(), 'go');

    /** The chance of `w` after "the <sub> sat on the". */
    const P = (mm: LM.Model, sub: string, w: string): number => mm.next(['the', sub, 'sat', 'on', 'the'])[LM.id[w]];

    /** The model as currently shown: with the plug-in pulled out when the learner unplugs it. */
    const view = (): LM.Model => {
      if (mode === 'lora' && !plugged) {
        const c = m.clone();
        c.lora = null;
        return c;
      }
      return m;
    };

    const draw = (): void => {
      const v = view();
      const deck = P(v, 'cat', 'deck');
      const mast = P(v, 'parrot', 'mast');
      const rug = P(v, 'dog', 'rug');
      bars.set([
        { t: 'cat → deck', p: deck, cls: 'hot' },
        { t: 'parrot → mast', p: mast, cls: 'c-where' },
        { t: 'dog → rug', p: rug, mark: 0.5, cls: rug < 0.25 ? 'c-bad' : 'c-good' },
      ]);
      set(
        st,
        h('div', h('b', tr ? tr.steps : 0), h('span', 'nudges of ' + STEPS)),
        h('div', h('b', UI.num(METHODS[mode].trained)), h('span', 'numbers being trained')),
        h('div', h('b', mode === 'mix' ? '104' : '52'), h('span', 'sentences in the training set')),
      );
      const done = !!tr && tr.steps >= STEPS;
      plug.hidden = !(mode === 'lora' && done);
      f.say(
        !tr || tr.steps === 0
          ? 'Before fine-tuning: the model has never seen a deck or a parrot, and it knows the dog is on the rug half the time ' +
              '(the red tick). Pick a method and press <b>Fine-tune</b>.'
          : !done
            ? 'Training on the ship stories…'
            : mode === 'full'
              ? 'The cat is now on the deck (' +
                pct(deck) +
                ') and the model has learned about parrots. But look at the dog: ' +
                '<b>rug has dropped to ' +
                pct(rug) +
                '</b>. With only ship stories to learn from, the model overwrote what it knew. ' +
                'This is called forgetting.'
              : mode === 'lora' && plugged
                ? 'Only 118 new numbers were trained, and the original 3,643 never moved. ' +
                  'With the plug-in attached the model behaves like a sailor, and the dog is forgotten here too (' +
                  pct(rug) +
                  '). The difference: switch the plug-in off below.'
                : mode === 'lora'
                  ? '<b>Unplugged.</b> The original model is back, untouched: dog on the rug ' +
                    pct(rug) +
                    '. One base model can carry many small plug-ins and swap between them in an instant.'
                  : 'Old and new together: the cat has moved to the deck (' +
                    pct(deck) +
                    '), parrots are known, and the dog still has its rug (' +
                    pct(rug) +
                    '). The 52 old stories kept reminding the model of what it knew. ' +
                    'The price: you need to keep some of the old data around.',
      );
    };

    const reset = (): void => {
      if (loop) loop.stop();
      m = base.clone();
      tr = null;
      plugged = true;
      go.disabled = false;
      go.textContent = 'Fine-tune';
      draw();
    };

    const run = (): void => {
      reset();
      if (mode === 'lora') m.addLoRA(2, 5);
      const trainer = new LM.Trainer(m, mode === 'mix' ? ship.concat(lib.slice(0, 52)) : ship, {
        mode: mode === 'lora' ? 'lora' : 'full',
        lr: mode === 'lora' ? 0.03 : 0.01,
        seed: 4,
      });
      tr = trainer;
      go.disabled = true;
      go.textContent = 'Training…';
      loop = UI.loop(host, () => {
        // a few nudges per frame, within a time budget, so the page stays smooth
        const t0 = Date.now();
        let did = 0;
        while (trainer.steps < STEPS && did < 3 && Date.now() - t0 < 14) {
          trainer.step();
          did++;
        }
        draw();
        if (trainer.steps >= STEPS) {
          go.textContent = 'Done';
          return false;
        }
        return true;
      });
      loop.stopped = () => {
        go.disabled = false;
        go.textContent = 'Fine-tune';
      };
    };

    UI.add(plug, [
      UI.seg<number>(
        [
          [1, 'Plug-in attached'],
          [0, 'Unplugged'],
        ],
        1,
        (v) => {
          plugged = !!v;
          draw();
        },
        { label: 'Plug-in' },
      ),
    ]);

    const pick = UI.seg<Mode>(
      MODES.map((k) => [k, METHODS[k].label] as const),
      mode,
      (v) => {
        mode = v;
        reset();
      },
      { wrap: true, label: 'Method' },
    );

    UI.add(f.body, [
      h(
        'div.lib.pad',
        ship.slice(0, 9).map((x) => [h('b', x.replace(' .', '.')), '   ']),
      ),
      h('div.mt', pick),
      h('div.row.mt', go, UI.btn('Reset', reset, 'ghost sm')),
      h('div.cols.c2.mt', h('div.pad', h('div.pad-h', 'Three tests: who sits where?'), bx, plug), st),
    ]);
    reset();
  },

  /* LoRA sizes: a frozen 16 × 43 table and the two thin strips that correct it. */
  lora: (host) => {
    const f = UI.fig(host, { do: 'Slide the rank: how thin are the strips?', tag: 'Real sizes' });
    let r = 2;
    const W = 340;
    const H = 170;
    // pixels per number
    const u = 5;
    const svg = s('svg', {
      viewBox: `0 0 ${W} ${H}`,
      width: '100%',
      role: 'img',
      'aria-label': 'A big frozen table and two thin trainable strips',
    });
    const st = h('div.stat.mt');

    const draw = (): void => {
      const tw = 43 * u;
      const th = 16 * u;
      const x0 = 70;
      const y0 = 14;
      set(
        svg,
        // the frozen table
        s('rect', {
          x: x0,
          y: y0,
          width: tw,
          height: th,
          rx: 4,
          fill: 'var(--line2)',
          stroke: 'var(--ink)',
          'stroke-width': 1.5,
          'stroke-dasharray': '5 4',
        }),
        s('text', { class: 'svgt', x: x0 + tw / 2, y: y0 + th / 2 + 4, 'text-anchor': 'middle' }, 'frozen table: 688 numbers'),
        // the tall strip on the left
        s('rect', {
          x: x0 - 14 - r * u,
          y: y0,
          width: r * u,
          height: th,
          rx: 2,
          fill: 'var(--mark)',
          stroke: 'var(--ink)',
          'stroke-width': 1.5,
        }),
        s('text', { class: 'svgm', x: x0 - 14 - (r * u) / 2, y: y0 + th + 14, 'text-anchor': 'middle' }, '16 × ' + r),
        // the wide strip underneath
        s('rect', {
          x: x0,
          y: y0 + th + 24,
          width: tw,
          height: r * u,
          rx: 2,
          fill: 'var(--mark)',
          stroke: 'var(--ink)',
          'stroke-width': 1.5,
        }),
        s('text', { class: 'svgm', x: x0 + tw + 6, y: y0 + th + 24 + (r * u) / 2 + 4 }, r + ' × 43'),
      );
      // 16 × r plus r × 43
      const n = r * 59;
      set(
        st,
        h('div', h('b', n), h('span', 'numbers in the two strips')),
        h('div', h('b', Math.round((n / 688) * 100) + '%'), h('span', 'of the table they correct')),
        h('div', h('b', '0.4%'), h('span', 'for a real 4,096-wide table at rank 8')),
      );
      f.say(
        'The two yellow strips multiply out to a correction as large as the whole table, but they hold only <b>' +
          n +
          '</b> numbers. A higher rank can express richer changes and costs more. ' +
          'In a real model one such table has 4,096 × 4,096, about 16.8 million numbers, and strips of rank 8 need just 65,536.',
      );
    };

    const sl = UI.slider({
      label: 'Rank',
      min: 1,
      max: 8,
      step: 1,
      value: 2,
      on: (v) => {
        r = Math.round(v);
        draw();
      },
    });

    UI.add(f.body, [sl.el, h('div.pad.mt', svg), st]);
    draw();
  },
});
