/**
 * Visuals for the lesson "finetune" (fine-tuning): ft, lora, ft-dials, lora-fit.
 * The training here is real: the pretrained 3,643-number transformer is fine-tuned in the browser.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, s, set, type Loop, type Chart, type Pt } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { model } from '@/visuals/shared';
import './figures.css';
import { PASSES, RATES, dialRun, type Rate } from './recipe';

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
    const bars = UI.bars(bx, { lw: '9.6em' });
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

    const start = [P(base, 'cat', 'deck'), P(base, 'parrot', 'mast'), P(base, 'dog', 'rug')];
    const delta = (x: number): string => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(1);
    const draw = (): void => {
      const v = view();
      const deck = P(v, 'cat', 'deck');
      const mast = P(v, 'parrot', 'mast');
      const rug = P(v, 'dog', 'rug');
      bars.set([
        { t: 'cat → deck', p: deck, mark: start[0], cls: 'hot' },
        { t: 'parrot → mast', p: mast, mark: start[1], cls: 'c-where' },
        { t: 'dog → rug', p: rug, mark: start[2], cls: rug < 0.25 ? 'c-bad' : 'c-good' },
      ]);
      [...bars.el.children].forEach((row, i) => {
        row.querySelector('.t')?.append(h('small.depth-full.ft-delta', ' ' + delta([deck, mast, rug][i] - start[i]) + ' pp'));
      });
      // the dog starts on its tick, so "crossed" means clearly off it. The track pulses: bars.set rewrites the row's classes.
      const track = bx.querySelectorAll('.bar-row .tr')[2];
      if (!crossed && tr && Math.abs(rug - start[2]) > 0.05) {
        crossed = true;
        if (UI.active(track)) UI.trace(track);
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
      f.say({
        idea: !tr
          ? 'The dashed ticks show all three starting chances.'
          : !plugged
            ? 'Removing the plug-in restores all three chances.'
            : rug < start[2] - 0.05
              ? 'The ship endings improve. The dog’s rug loses ground.'
              : 'Watch the ship endings and the rug side by side.',
        closer:
          'Changes in points: deck ' + delta(deck - start[0]) + ', mast ' + delta(mast - start[1]) + ', rug ' + delta(rug - start[2]) + '.',
        full:
          METHODS[mode].trained +
          ' trainable weights. ' +
          (tr?.steps ?? 0) +
          ' of ' +
          STEPS +
          ' nudges. Rug: ' +
          pct(start[2]) +
          ' → ' +
          pct(rug) +
          '.',
      });
    };

    const reset = (): void => {
      if (loop) loop.stop();
      m = base.clone();
      tr = null;
      plugged = true;
      plugSwitch.setValue(1);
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

    const plugSwitch = UI.seg<number>(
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
    );
    plug.append(plugSwitch);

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
      ['Three tests', h('div.pad', h('div.pad-h', 'Finish “the … sat on the”'), bx)],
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
    const grid = s('g', { class: 'lora-grid depth-full' });
    for (let i = 1; i < 43; i++) grid.append(s('line', { x1: x0 + u * i, x2: x0 + u * i, y1: y0, y2: y0 + th }));
    for (let i = 1; i < 16; i++) grid.append(s('line', { x1: x0, x2: x0 + tw, y1: y0 + u * i, y2: y0 + u * i }));
    const output = s('rect', { class: 'depth-full', x: x0, y: y0 + th - u, width: tw, height: u, fill: 'var(--deep)' });
    const tallT = s('text', { class: 'svgm depth-closer', x: 2, y: y0 + th + 14 });
    const wideT = s('text', { class: 'svgm depth-closer', x: x0 + tw, y: y1 - 4, 'text-anchor': 'end' });
    const svg = s(
      'svg',
      { viewBox: '0 0 320 140', width: '100%', role: 'img', 'aria-label': 'A big frozen table and two thin trainable strips' },
      s('rect', { x: x0, y: y0, width: tw, height: th, rx: 4, fill: 'var(--line2)', ...ink, 'stroke-dasharray': '5 4' }),
      grid,
      output,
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
      wide.setAttribute('height', String(t));
    };

    const draw = (): void => {
      tallT.textContent = 'A: 16 × ' + r;
      wideT.textContent = 'B: ' + r + ' × 43';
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
      f.say({
        idea: 'Train ' + n + ' numbers in the strips. The grid stays frozen.',
        closer: n + ' weights are about ' + Math.round((n / 688) * 100) + '% of the output table.',
        full: '16 × ' + r + ' + ' + r + ' × 43 = ' + n + ' weights, versus 688 in the table.',
      });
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

  /* Step size and number of passes: three real runs, trained once, then read off by the slider. */
  'ft-dials': (host) => {
    const f = UI.fig(host, { do: 'Choose a step size, then drag the passes', tag: 'real' });
    const runs = new Map(RATES.map((r) => [r, dialRun(r)]));
    let rate: Rate = RATES[1];
    let p = 0;
    let ready = false;
    const ch = UI.chart({
      w: 340,
      h: 122,
      x: [0, PASSES],
      y: [0, 3.5],
      xt: [0, 10, 30, PASSES],
      yt: [0, 1, 2, 3],
      label: 'Loss on the ship stories and on the old library, pass by pass',
    });
    captions(ch, 'passes', 'loss');
    const st = h('div.stat');

    const draw = (): void => {
      const { ship, old } = runs.get(rate)!;

      ch.clear();
      ch.g.appendChild(s('line', { class: 'ax depth-closer', x1: ch.sx(p), x2: ch.sx(p), y1: ch.sy(0), y2: ch.sy(3.5) }));
      // drawn only as far as the slider has been dragged, so the answer is not given away
      const upTo = (list: number[]): Pt[] => list.slice(0, p + 1).map((v, i) => [i, v]);
      ch.line(upTo(old), 'ln2');
      ch.line(upTo(ship));
      ch.dot(0, old[0], 3).classList.add('ft-start', 'depth-closer');
      ch.dot(0, ship[0], 3).classList.add('ft-start', 'depth-closer');
      ch.dot(p, old[p], 4);
      ch.dot(p, ship[p], 4);
      set(
        st,
        h('div', h('b', ship[p].toFixed(2)), h('span', 'ship stories, solid')),
        h('div', h('b', old[p].toFixed(2)), h('span', 'old library, dashed')),
      );
      if (!ready) return f.say('Computing three step-size runs…');
      const deltaLoss = (series: number[]): string => {
        const change = series[p] - series[0];
        return (change >= 0 ? '+' : '−') + Math.abs(change).toFixed(2);
      };
      [ship, old].forEach((series, i) => st.children[i].append(h('span.depth-full', deltaLoss(series) + ' vs start')));
      f.say({
        idea:
          p === 0
            ? 'Drag passes to trace both lines.'
            : ship[p] < ship[0]
              ? 'The ship loss fell. Check what happened to the old library.'
              : 'The ship loss is at or above the starting value.',
        closer:
          'Pass ' +
          p +
          ': ship ' +
          ship[0].toFixed(2) +
          ' → ' +
          ship[p].toFixed(2) +
          ', old ' +
          old[0].toFixed(2) +
          ' → ' +
          old[p].toFixed(2) +
          '.',
        full: 'Step size ' + rate + ' after ' + p + ' passes: ship loss ' + deltaLoss(ship) + ', old loss ' + deltaLoss(old) + '.',
      });
    };

    const sl = UI.slider({
      label: 'Passes over the ship stories',
      min: 0,
      max: PASSES,
      step: 1,
      value: 0,
      on: (v) => {
        p = v;
        draw();
      },
    });
    const input = sl.el.querySelector('input')!;
    /** one more pass of each of the three runs; false once they are all done */
    const work = (): boolean => [...runs.values()].map((r) => r.pass()).some(Boolean);
    const finish = (): void => {
      while (work());
      ready = true;
      input.disabled = false;
      draw();
    };

    UI.add(f.body, [
      h(
        'div.stack',
        UI.chips<Rate>(
          RATES,
          rate,
          (v) => {
            rate = v;
            draw();
          },
          { label: 'Step size' },
        ),
        sl.el,
      ),
    ]);
    UI.add(f.side, [h('div.pad', ch.el), st]);
    draw();
    if (!UI.motion()) return finish();
    input.disabled = true;
    const loop = UI.loop(host, () => {
      if (work()) return true;
      finish();
      return false;
    });
    // shortcut: leaving mid-run finishes the rest in one go (about a second), since a figure is built only once
    loop.stopped = finish;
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
    const earlier = h('p.note.ft-ranks');
    const final = (pts: Pt[]): string => pts[pts.length - 1][1].toFixed(2);

    const draw = (): void => {
      ch.clear();
      ch.g.appendChild(s('line', { class: 'ax', x1: ch.sx(0), x2: ch.sx(STEPS), y1: ch.sy(lowest), y2: ch.sy(lowest) }));
      ch.text(STEPS, lowest, 'data floor', 'svgm depth-full', 'end').setAttribute('dy', '-5');
      ch.dot(0, before).classList.add('ft-start', 'depth-closer');
      const now = running ?? kept.get(rank);
      const label = (k: number, pts: Pt[], active: boolean): void => {
        if (pts.length < 2) return;
        ch.line(pts, active ? 'ln' : 'ln2');
        const [x, y] = pts.at(-1)!;
        ch.dot(x, y, active ? 4 : 2);
        if (active) ch.text(x - 2, y, 'rank ' + k, 'svgm', 'end').setAttribute('dy', '-8');
      };
      for (const [k, pts] of kept) if (k !== rank) label(k, pts, false);
      if (now) label(rank, now, true);
      earlier.textContent = [...kept]
        .filter(([k]) => k !== rank)
        .map(([k, pts]) => 'r' + k + ' ' + final(pts))
        .join(' · ');
      earlier.hidden = !earlier.textContent;
      const n = MX.loraSize(rank);
      const done = kept.get(rank);
      f.say({
        idea: done
          ? 'Rank ' + rank + ' finished at loss ' + final(done) + '.'
          : 'Start at loss ' + before.toFixed(2) + '. Train to draw a trace.',
        closer: 'Rank ' + rank + ', ' + n + ' trainable weights. Dashed traces mark other ranks.',
        full:
          'Rank ' +
          rank +
          ': ' +
          n +
          ' weights, ' +
          (now?.at(-1)?.[0] ?? 0) +
          ' nudges. Loss ' +
          before.toFixed(2) +
          ' → ' +
          (now ? final(now) : before.toFixed(2)) +
          '. Floor ' +
          lowest.toFixed(2) +
          '.',
      });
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
    f.side.appendChild(h('div.pad', ch.el, earlier));
    draw();
  },
});
