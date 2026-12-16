/**
 * Visuals for the lesson "finetune" (fine-tuning): ft, lora.
 * The training here is real: the pretrained 3,643-number transformer is fine-tuned in the browser.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop, type Chart, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { model } from '@/visuals/shared';

type Mode = 'full' | 'lora' | 'mix';

interface Method {
  label: string;
  /** how many numbers this method trains */
  trained: number;
}

const METHODS: Record<Mode, Method> = {
  full: { label: 'Every number', trained: 3643 },
  lora: { label: 'Plug-in', trained: 118 },
  mix: { label: 'With old stories', trained: 3643 },
};

const MODES: readonly Mode[] = ['full', 'lora', 'mix'];

/** Axis captions on lines of their own: the kit's `xl` runs into the last tick, and its `yl` into a curve that reaches the top. */
const captions = (ch: Chart, x: string, y: string): void => {
  // 10px wider, for the half of the last tick label that the kit lets hang over the edge
  ch.el.setAttribute('viewBox', `0 -14 ${ch.W + 10} ${ch.H + 28}`);
  ch.el.append(s('text', { x: ch.W - 10, y: ch.H + 10, 'text-anchor': 'end' }, x), s('text', { x: 4, y: -3 }, y));
};

export default defineVisuals({
  /* Fine-tune the pretrained model on ship stories, three ways, and watch what it forgets. */
  ft: (host) => {
    const f = UI.fig(host, { do: 'Fine-tune the pretrained model on ship stories', tag: 'real', say: 'right' });
    const base = model();
    const ship = LM.shipLibrary();
    const lib = LM.library();
    const STEPS = 150;
    let mode: Mode = 'full';
    let m: LM.Model;
    let tr: LM.Trainer | null;
    let loop: Loop | null = null;
    let plugged = true;
    /** whether the dog's bar has already flashed in this run */
    let crossed = false;
    const bx = h('div');
    const bars = UI.bars(bx, { lw: '8.6em' });
    const st = h('div.stat');
    const plug = h('div', { hidden: true });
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
      // the dog starts on its tick, so "crossed" means clearly off it. The track pulses: bars.set rewrites the row's classes.
      const track = bx.querySelectorAll('.bar-row .tr')[2];
      if (!crossed && tr && Math.abs(rug - 0.5) > 0.05) {
        crossed = true;
        if (UI.active(track)) UI.pulse(track);
      }
      set(
        st,
        h('div', h('b', tr ? tr.steps : 0), h('span', 'nudges of ' + STEPS)),
        h('div', h('b', UI.num(METHODS[mode].trained)), h('span', 'numbers trained')),
        h('div', h('b', mode === 'mix' ? '104' : '52'), h('span', 'training sentences')),
      );
      const done = !!tr && tr.steps >= STEPS;
      plug.hidden = !(mode === 'lora' && done);
      // the plug-in switch takes the place of the finished Fine-tune button
      go.hidden = !plug.hidden;
      f.say(
        !tr || tr.steps === 0
          ? 'Before: it has never seen a deck or a parrot, and knows the dog is on the rug half the time (the red tick). ' +
              'Pick a method and press <b>Fine-tune</b>.'
          : !done
            ? 'Training on the ship stories…'
            : mode === 'full'
              ? 'The cat is on the deck (' +
                pct(deck) +
                '), parrots are known, but the dog’s <b>rug is down to ' +
                pct(rug) +
                '</b>: it overwrote what it knew. This is forgetting.'
              : mode === 'lora' && plugged
                ? 'Only 118 new numbers were trained, and the original 3,643 never moved. The dog is forgotten here too (' +
                  pct(rug) +
                  '), until you unplug.'
                : mode === 'lora'
                  ? '<b>Unplugged.</b> The original model is back, untouched: dog on the rug ' +
                    pct(rug) +
                    '. One base model can carry many plug-ins and swap them in an instant.'
                  : 'The cat is on the deck (' +
                    pct(deck) +
                    '), parrots are known, and the dog keeps its rug (' +
                    pct(rug) +
                    '): 52 old stories kept reminding it. The price: keep some old data.',
      );
    };

    const reset = (): void => {
      if (loop) loop.stop();
      m = base.clone();
      tr = null;
      plugged = true;
      crossed = false;
      go.disabled = false;
      go.textContent = 'Fine-tune';
      draw();
    };

    const run = (): void => {
      reset();
      // show the tests while they move
      views.querySelector<HTMLButtonElement>(':scope > .seg button')?.click();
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
          [1, 'Plugged in'],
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

    const views = UI.panels([
      ['Three tests', h('div.pad', h('div.pad-h', 'Three tests: who sits where?'), bx)],
      [
        'Training text',
        h(
          'div.pad',
          h('div.pad-h', 'Ship stories it trains on'),
          h(
            'div.lib',
            { 'data-clip-ok': '' },
            ship.slice(0, 9).map((x) => [h('b', x.replace(' .', '.')), '   ']),
          ),
        ),
      ],
    ]);

    UI.add(f.body, [h('div.stack', pick, h('div.row', go, plug, UI.btn('Reset', reset, 'ghost sm')), st)]);
    f.side.appendChild(views);
    reset();
  },

  /* LoRA sizes: a frozen 16 × 43 table and the two thin strips that correct it. */
  lora: (host) => {
    const f = UI.fig(host, { do: 'Slide the rank: how thin are the strips?', tag: 'Real sizes' });
    let r = 2;
    /** the thickness drawn now, in ranks; it glides to r */
    let drawn = r;
    let glide: Loop | null = null;
    // pixels per number
    const u = 4.5;
    const tw = 43 * u;
    const th = 16 * u;
    const x0 = 70;
    const y0 = 6;
    const y1 = y0 + th + 22;
    const ink = { stroke: 'var(--ink)', 'stroke-width': 1.5 };
    const tall = s('rect', { y: y0, height: th, rx: 2, fill: 'var(--mark)', ...ink });
    const wide = s('rect', { x: x0, y: y1, width: tw, rx: 2, fill: 'var(--mark)', ...ink });
    const tallT = s('text', { class: 'svgm', y: y0 + th + 14, 'text-anchor': 'middle' });
    const wideT = s('text', { class: 'svgm', x: x0 + tw + 6 });
    const svg = s(
      'svg',
      { viewBox: '0 0 320 140', width: '100%', role: 'img', 'aria-label': 'A big frozen table and two thin trainable strips' },
      s('rect', { x: x0, y: y0, width: tw, height: th, rx: 4, fill: 'var(--line2)', ...ink, 'stroke-dasharray': '5 4' }),
      s(
        'text',
        { class: 'svgt', x: x0 + tw / 2, y: y0 + th / 2 + 4, 'text-anchor': 'middle', style: 'font-size: 11px' },
        'frozen table: 688 numbers',
      ),
      tall,
      wide,
      tallT,
      wideT,
    );
    const st = h('div.stat.mt');

    const strips = (k: number): void => {
      drawn = k;
      const t = k * u;
      tall.setAttribute('x', String(x0 - 14 - t));
      tall.setAttribute('width', String(t));
      tallT.setAttribute('x', String(x0 - 14 - t / 2));
      wide.setAttribute('height', String(t));
      wideT.setAttribute('y', String(y1 + t / 2 + 4));
    };

    const draw = (): void => {
      tallT.textContent = '16 × ' + r;
      wideT.textContent = r + ' × 43';
      const from = drawn;
      glide?.stop();
      glide = UI.tween(host, 300, (t) => strips(from + (r - from) * t));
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
          '</b> numbers. A higher rank can express richer changes and costs more.',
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

    UI.add(f.body, [sl.el, st]);
    f.side.appendChild(h('div.pad.lora-pad', svg));
    draw();
  },

  /* Train a real plug-in of the chosen rank on the ship stories, and compare the ranks tried so far. */
  'lora-fit': (host) => {
    const f = UI.fig(host, { do: 'Pick a rank and train the plug-in', tag: 'real' });
    const M = model();
    const ship = LM.shipLibrary();
    const before = M.loss(ship);
    const lowest = MX.floorOf(ship);
    const STEPS = 300;
    /** finished runs by rank, oldest first */
    const kept = new Map<number, Pt[]>();
    let rank = 2;
    let running: Pt[] | null = null;
    let loop: Loop | null = null;
    const ch = UI.chart({
      w: 340,
      h: 128,
      x: [0, STEPS],
      y: [0.3, 3],
      xt: [0, 150, STEPS],
      yt: [0.5, 1, 2, 3],
      label: 'Loss on the ship stories while the plug-in trains',
    });
    captions(ch, 'nudges', 'loss');
    const final = (pts: Pt[]): string => pts[pts.length - 1][1].toFixed(2);

    const draw = (): void => {
      ch.clear();
      ch.g.appendChild(s('line', { class: 'ax', x1: ch.sx(0), x2: ch.sx(STEPS), y1: ch.sy(lowest), y2: ch.sy(lowest) }));
      ch.text(STEPS, 1.15, 'lowest possible', 'svgm', 'end');
      const now = running ?? kept.get(rank);
      for (const [k, pts] of kept) if (k !== rank) ch.line(pts, 'ln2');
      if (now && now.length > 1) ch.line(now);
      const n = MX.loraSize(rank);
      const done = kept.get(rank);
      if (running || !done) {
        f.say(
          'Rank <b>' +
            rank +
            '</b>: the plug-in has <b>' +
            n +
            '</b> numbers, ' +
            Math.round((n / M.sz.U) * 100) +
            '% of the ' +
            M.sz.U +
            ' in the table it corrects. Untrained, the loss on the ship stories is <b>' +
            before.toFixed(2) +
            '</b>.',
        );
        return;
      }
      const earlier = [...kept].filter(([k]) => k !== rank).map(([k, pts]) => 'rank ' + k + ', ' + final(pts));
      const text = (list: string[]): string =>
        'Rank <b>' +
        rank +
        '</b>, <b>' +
        n +
        '</b> numbers: the loss fell from ' +
        before.toFixed(2) +
        ' to <b>' +
        final(done) +
        '</b>.' +
        (list.length ? ' Earlier: ' + list.join('; ') + '.' : '') +
        ' The lowest these stories allow is ' +
        lowest.toFixed(2) +
        '.';
      const all = text(earlier);
      f.say(all.replace(/<[^>]+>/g, '').length > 170 ? text(earlier.slice(-2)) : all);
    };

    const sl = UI.slider({
      label: 'Rank',
      min: 1,
      max: 8,
      step: 1,
      value: rank,
      on: (v) => {
        rank = v;
        draw();
      },
    });
    const input = sl.el.querySelector('input')!;
    const lock = (on: boolean): void => {
      go.disabled = clear.disabled = input.disabled = on;
      go.textContent = on ? 'Training…' : 'Train this plug-in';
    };
    const go = UI.btn(
      'Train this plug-in',
      () => {
        const { model: m, trainer } = MX.loraRun(M, rank, ship);
        const pts: Pt[] = [[0, before]];
        running = pts;
        lock(true);
        draw();
        loop = UI.loop(host, () => {
          for (let i = 0; i < 10; i++) trainer.step();
          pts.push([trainer.steps, m.loss(ship)]);
          if (trainer.steps >= STEPS) {
            running = null;
            // re-inserted, so the map stays in the order the runs finished
            kept.delete(rank);
            kept.set(rank, pts);
            lock(false);
          }
          draw();
          return !!running;
        });
        loop.stopped = () => {
          running = null;
          lock(false);
          draw();
        };
      },
      'go',
    );
    const clear = UI.btn(
      'Clear',
      () => {
        kept.clear();
        draw();
      },
      'ghost sm',
    );
    UI.add(f.body, [h('div.stack', sl.el, h('div.row', go, clear))]);
    f.side.appendChild(h('div.pad', ch.el));
    draw();
  },
});
