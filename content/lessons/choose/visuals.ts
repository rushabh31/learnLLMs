import { labelDepth, measureDepth } from '../figure-label';
/* Visuals for the lesson "choose" (choosing the next word: temperature, top-p, and what they do to stories). */
import * as LM from '@/model/engine';
import { UI, h, s, set, pct, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { model } from '@/visuals/shared';
import './figures.css';
import { TAUGHT, path, trap } from './recipe';

/** A temperature setting and the heading shown above its stories. */
interface TempSetting {
  temp: number;
  title: string;
}

export default defineVisuals({
  temp: (host) => {
    const f = UI.fig(host, {
      do: 'Turn the temperature, then roll the dice',
      tag: 'real',
    });
    const M = model();
    const ctx = ['the', 'cat', 'sat', 'on', 'the'];
    const fw = M.forward(LM.context(ctx));
    const z = fw.logits[fw.T - 1];
    // the six favourites at temperature 1; the bars keep this order
    const order = LM.top(fw.probs[fw.T - 1], 6).map((x) => x.i);
    let T = 1;
    const bars = UI.bars(f.side, { lw: '4.2em' });
    const tally = h('p.note.mt');
    let run: Loop | null = null;

    // the rolls so far: tally marks on the bars, and the same counts in words
    const show = (rolls: readonly number[]): void => {
      order.forEach((id, k) => (bars.el.children[k] as HTMLElement).style.setProperty('--n', String(rolls.filter((x) => x === id).length)));
      const count: Record<string, number> = {};
      for (const i of rolls) count[LM.vocab[i]] = (count[LM.vocab[i]] || 0) + 1;
      tally.textContent = Object.keys(count)
        .sort((a, b) => count[b] - count[a])
        .map((w) => w + '\u00a0×' + count[w])
        .join('  ·  ');
      tally.hidden = !rolls.length;
    };

    const draw = (): void => {
      const p = LM.softmax(z, T);
      bars.set(
        order.map((i, n) => ({
          t: LM.vocab[i],
          p: p[i],
          mark: fw.probs[fw.T - 1][i],
          cls: n === 0 ? 'hot' : '',
        })),
      );
      const weight = Math.exp((z[LM.id.mat] - Math.max(...z)) / T);
      measureDepth(f.side, [
        'Six candidate chances',
        'Ticks: temperature 1',
        `Mat ≈ ${weight.toFixed(2)} ÷ ${(weight / p[LM.id.mat]).toFixed(2)}`,
      ]);
      f.say({
        idea:
          T < 1
            ? 'Cooling concentrates the chance on the favourite.'
            : T > 1
              ? 'Heating gives the other words more room.'
              : 'At temperature 1 these are the model’s original chances.',
        closer: `Mat gets ${pct(p[LM.id.mat])}, compared with ${pct(fw.probs[fw.T - 1][LM.id.mat])} at temperature 1.`,
        full: `Mat’s weight exp((score − max)/T) ≈ ${Math.exp((z[LM.id.mat] - Math.max(...z)) / T).toFixed(3)}. Normalising gives ≈ ${(100 * p[LM.id.mat]).toFixed(2)}%.`,
      });
    };

    const roll = (): void => {
      const p = LM.softmax(z, T);
      const rolls = Array.from({ length: 20 }, () => LM.sample(p));
      run?.stop();
      // undo the tween's easing, so the rolls land 40 ms apart
      run = UI.tween(host, 440, (t) => show(rolls.slice(0, Math.max(1, Math.round((1 - Math.cbrt(1 - t)) * 20)))));
    };

    const sl = UI.slider({
      label: 'Temperature',
      min: 0.2,
      max: 2,
      step: 0.1,
      value: 1,
      fmt: (v) => v.toFixed(1),
      lo: 'cold, careful',
      hi: 'hot, adventurous',
      on: (v) => {
        T = v;
        run?.stop();
        show([]);
        draw();
      },
    });
    UI.add(f.body, [UI.toks(ctx, { blank: '?' }), h('div.mt', sl.el)]);
    UI.add(f.side, [h('div.row.mt', UI.btn('Roll 20 times', roll, 'go')), tally]);
    draw();
    show([]);
  },

  topp: (host) => {
    const f = UI.fig(host, {
      do: 'Cut off the unlikely tail',
      tag: 'real',
    });
    const M = model();
    const fw = M.forward(LM.context('the'));
    const p = fw.probs[fw.T - 1];
    const top = LM.top(p, LM.V);
    let P = 0.9;
    const bars = UI.bars(f.side, { lw: '4.2em' });
    /** where the cut line is drawn: the number of rows above it */
    let at = -1;
    let run: Loop | null = null;

    const draw = (): void => {
      const { kept, sum: cum } = MX.topP(p, P);
      const n = kept.length;
      // nine rows are shown; the line sweeps to its new place and rows switch as it passes
      const paint = (): void =>
        bars.set(
          top.slice(0, 9).map((x, i) => ({
            t: x.w,
            p: i < n ? x.p / cum : 0,
            mark: x.p,
            v: i < n ? pct(x.p / cum) : 'cut',
            cls: i < n ? 'hot' : 'off',
          })),
          { max: 1 },
        );
      const from = at;
      const move = (m: number): void => {
        at = m;
        bars.el.style.setProperty('--cut', String(Math.min(m, 9)));
        bars.el.classList.toggle('all', m >= 9);
      };
      paint();
      run?.stop();
      if (from < 0) move(n);
      else run = UI.tween(host, 350, (t) => move(Math.round(from + (n - from) * t)));
      measureDepth(f.side, [
        `${n} retained${n > 9 ? ' · ' + (n - 9) + ' below list' : ''}`,
        `Target ${pct(P)} → kept ${pct(cum)}`,
        `${top[0].w}: ${(100 * top[0].p).toFixed(1)}% ÷ ${cum.toFixed(3)}`,
      ]);
      f.say({
        idea: `Only the ${n} kept words can be drawn.`,
        closer: `Target ${pct(P)}. Kept mass ${pct(cum)}${n > 9 ? ' including ' + (n - 9) + ' words below the list' : ''}.`,
        full: `${top[0].w}: original ${top[0].p.toFixed(4)} ÷ kept mass ${cum.toFixed(4)} ≈ ${((100 * top[0].p) / cum).toFixed(2)}%.`,
      });
    };

    const sl = UI.slider({
      label: 'Top-p: how much of the chance to keep',
      min: 0.3,
      max: 1,
      step: 0.05,
      value: 0.9,
      fmt: (v) => Math.round(v * 100) + '%',
      lo: 'strict',
      hi: 'keep everything',
      on: (v) => {
        P = v;
        draw();
      },
    });
    UI.add(f.body, [UI.toks(['the'], { blank: '?' }), h('div.mt', sl.el)]);
    draw();
  },

  stories: (host) => {
    const f = UI.fig(host, {
      do: 'Same model, three temperatures',
      tag: 'real',
    });
    const M = model();
    const temps: TempSetting[] = [
      { temp: 0.3, title: 'Cold, 0.3' },
      { temp: 1, title: 'Neutral, 1.0' },
      { temp: 2.2, title: 'Hot, 2.2' },
    ];
    const pads = temps.map(() => h('div.story'));

    const write = (): void => {
      let sample = '';
      let same = 0;
      const fw = M.forward(LM.context([]));
      const start = fw.logits[fw.T - 1];
      temps.forEach((t, i) => {
        const lines: string[] = [];
        const draws: number[][] = [];
        for (let n = 0; n < 2; n++) {
          const ids = M.write([], 9, { temp: t.temp, stop: true });
          draws.push(ids);
          lines.push(
            ids
              .map((c) => LM.vocab[c])
              .join(' ')
              .replace(' .', '.'),
          );
        }
        const split = lines.map((line) => line.split(' '));
        const first = split[0].findIndex((word, j) => word !== split[1][j]);
        if (i === 0) sample = split[0][0].replace(/\.$/, '') || '.';
        if (lines[0] === lines[1]) same++;
        set(
          pads[i],
          split.map((words) =>
            h(
              'div',
              words.map((word, j) => [' ', j === first ? h('u', word) : word]),
              words.at(-1)?.endsWith('.') ? null : ' …',
            ),
          ),
        );
        const stop = draws[0].findIndex((id, j) => id !== draws[1][j]);
        const match = stop === -1 ? Math.min(draws[0].length, draws[1].length) : stop;
        const chosen = draws.find((ids) => ids[match] !== undefined);
        const measured = chosen
          ? LM.softmax(M.forward(LM.context(chosen.slice(0, match))).logits[Math.min(match, LM.T - 1)], t.temp)[chosen[match]]
          : undefined;
        const title = pads[i].previousElementSibling;
        if (title)
          labelDepth(title, [
            t.title,
            `T ${t.temp} · ${measured === undefined ? 'same' : match + ' match'}`,
            `T ${t.temp} · ${measured === undefined ? 'same' : LM.vocab[chosen![match]] + ' ' + pct(measured)}`,
          ]);
        UI.trace(pads[i]);
      });
      f.say({
        idea: 'Compare the two actual draws at each temperature.',
        closer: `${same} of the three pairs of draws are identical.`,
        full: `For the first generated token in the cold sample, P(${sample}) ≈ ${(100 * LM.softmax(start, temps[0].temp)[LM.id[sample]]).toFixed(2)}% at T = 0.3.`,
      });
    };

    UI.add(f.body, [
      h(
        'div.three',
        temps.map((t, i) => h('div.pad', h('div.pad-h', t.title), pads[i])),
      ),
      h('div.row.mt', UI.btn('Write again', write, 'go')),
    ]);
    write();
  },

  'temp-entropy': (host) => {
    const f = UI.fig(host, { do: 'Slide the temperature. How undecided is the model?', tag: 'real' });
    const fw = model().forward(LM.context('the cat sat on the'));
    const z = fw.logits[fw.T - 1];
    const words = (T: number): number => MX.choices(LM.softmax(z, T));
    const ch = UI.chart({
      w: 340,
      h: 150,
      x: [0.2, 2],
      y: [1, 8],
      xt: [0.2, 1, 2],
      yt: [1, 2, 4, 6, 8],
      label: 'Words the model is torn between, by temperature',
    });
    // axis labels placed by hand: in the kit's spots they sit on the rising curve and on the tick "2"
    ch.el.appendChild(s('text', { x: ch.pl + 6, y: 18 }, 'words'));
    ch.el.appendChild(s('text', { x: ch.sx(1.5), y: ch.H - 6, 'text-anchor': 'middle' }, 'temperature'));
    ch.line(Array.from({ length: 37 }, (_, i) => [0.2 + i * 0.05, words(0.2 + i * 0.05)] as const));
    let at = 1;
    const reference = s('line', { x1: ch.sx(1), x2: ch.sx(1), y1: 10, y2: ch.sy(1), class: 'ax', 'stroke-dasharray': '3 4' });
    const guide = s('path', { fill: 'none', stroke: 'var(--deep)', 'stroke-width': 1 });
    ch.g.append(reference, guide);
    const moveGuide = (t: number): void => guide.setAttribute('d', `M${ch.sx(0.2)} ${ch.sy(words(t))} H${ch.sx(t)} V${ch.sy(1)}`);
    const dot = ch.dot(at, words(at));
    moveGuide(at);
    let glide: Loop | null = null;
    const st = h('div.stat');

    const draw = (T: number): void => {
      const p = LM.softmax(z, T);
      const n = MX.choices(p).toFixed(1);
      const mat = pct(p[LM.id.mat]);
      set(
        st,
        h('div', h('b', mat), h('span', 'chance of mat')),
        h('div', h('b', n), h('span', 'words it is torn between')),
        h(
          'div',
          labelDepth(h('b'), [`T ${T.toFixed(1)}`, MX.choices(LM.softmax(z, 1)).toFixed(1), MX.entropy(p).toFixed(2)]),
          labelDepth(h('span'), ['temperature', 'choices at T = 1', 'entropy in nats']),
        ),
      );
      glide?.stop();
      const from = at;
      if (from !== T)
        glide = UI.tween(host, 300, (x) => {
          at = from + (T - from) * x;
          dot.setAttribute('cx', String(ch.sx(at)));
          dot.setAttribute('cy', String(ch.sy(words(at))));
          moveGuide(at);
        });
      f.say({
        idea:
          T < 1 ? 'Cooling leaves fewer plausible choices.' : T > 1 ? 'Heating spreads the chances out.' : 'This is the original spread.',
        closer: `Effective choices ≈ ${n}. Mat has ${mat} chance.`,
        full: `exp(${MX.entropy(p).toFixed(3)} nats) ≈ ${n} equally likely choices. The vocabulary has ${LM.V} tokens.`,
      });
    };

    const sl = UI.slider({
      label: 'Temperature',
      min: 0.2,
      max: 2,
      step: 0.1,
      value: 1,
      fmt: (v) => v.toFixed(1),
      lo: 'cold',
      hi: 'hot',
      on: draw,
    });
    f.body.appendChild(h('div.stack', sl.el, st));
    f.side.appendChild(h('div.pad', ch.el));
    draw(1);
  },

  beam: (host) => {
    const f = UI.fig(host, { do: 'Pick the first word, then let two scouts go ahead', tag: 'real' });
    const paths = { cat: path('cat'), dog: path('dog') };
    type First = keyof typeof paths;
    const firsts: readonly First[] = ['cat', 'dog'];
    let picked: First | null = null;
    let keep = 1;
    /** how many words each path shows */
    let k = 1;

    /** 0.301 -> "30.1%", 0.6 -> "60%" */
    const fmt = (p: number): string => (p * 100).toFixed(1).replace(/\.0$/, '') + '%';
    const b = (x: string): string => '<b>' + x + '</b>';
    const at = (w: First): number => paths[w][Math.min(k, paths[w].length) - 1].p;
    const out = h('div');
    const length = (): number => (keep === 2 ? Math.max(paths.cat.length, paths.dog.length) : paths[picked!].length);

    const column = (w: First): HTMLElement => {
      const rival = w === 'cat' ? 'dog' : 'cat';
      const followed = keep === 2 || w === picked;
      const lead = keep === 2 ? at(w) > at(rival) : w === picked;
      const done = k >= paths[w].length;
      return h(
        'div.path' + (lead ? '.lead' : '.behind') + (followed ? '' : '.dropped'),
        h('h4', !followed ? 'dropped' : keep === 1 ? (done ? 'finished' : 'your path') : lead ? 'leading' : 'behind'),
        paths[w]
          .slice(0, followed ? k : 1)
          .map((n, i) =>
            h(
              'div.node',
              h('span', n.w),
              labelDepth(h('span'), [
                fmt(n.p),
                `${fmt(n.p)} total`,
                i > 0 && i === k - 1 ? `×${(n.p / paths[w][i - 1].p).toFixed(3)}` : fmt(n.p),
              ]),
            ),
          ),
      );
    };

    const say = (): string => {
      if (!picked) return `After “the”: cat ${b(fmt(paths.cat[0].p))}, dog ${b(fmt(paths.dog[0].p))}. Pick one.`;
      const done = k >= length();
      if (keep === 2) {
        if (done)
          return 'The likeliest whole sentence started with the less likely word. Greedy choosing could never have found it. On our main model this trap never opens: there, greedy and beam agree from every start we tried.';
        if (k === 1) return `Two sentences alive. Cat ${b(fmt(at('cat')))} leads, dog ${b(fmt(at('dog')))}.`;
        if (k === 2)
          return `Two sentences alive. Dog ate ${b(fmt(at('dog')))} has passed cat sat ${b(fmt(at('cat')))}: the leader has changed after one more word.`;
        return `Each grows by its likeliest word. The dog sentence is at ${b(fmt(at('dog')))}, the cat sentence at ${b(fmt(at('cat')))}.`;
      }
      if (picked === 'dog') {
        if (done)
          return `“The dog ate the bone.” keeps its whole ${b(fmt(at('dog')))}: twice the chance of the best cat sentence. Now keep 2 sentences and watch them race.`;
        if (k === 1) return 'Dog, the less likely word. Now keep taking the likeliest next word.';
        return `After dog, the chosen words have chances close to 100%. The sentence so far is still around ${b(fmt(at('dog')))}.`;
      }
      if (done)
        return `“The cat sat on the mat.” has a chance of ${b(fmt(at('cat')))}. Every choice was the most likely one. Now keep 2 sentences and watch the other path.`;
      if (k === 1) return 'Cat, the likelier word. Now keep taking the likeliest next word.';
      if (k === 2) {
        const [x, y, z] = LM.top(trap().next(['the', 'cat']), 3);
        return `Cats do several things here: ${x.w} ${b(pct(x.p))}, ${y.w} ${pct(y.p)}, ${z.w} ${pct(z.p)}. The sentence so far is down to ${b(fmt(at('cat')))}.`;
      }
      if (k === 5) {
        const [x, y] = LM.top(trap().next(['the', 'cat', 'sat', 'on', 'the']), 2);
        return `Torn again: ${x.w} ${b(pct(x.p))}, ${y.w} ${pct(y.p)}. The sentence so far is down to ${b(fmt(at('cat')))}.`;
      }
      return `The next word is highly likely. The sentence so far is around ${b(fmt(at('cat')))}.`;
    };

    const draw = (): void => {
      set(
        out,
        picked
          ? h('div.branch-tree', h('div.branch-root', 'the'), h('div.paths', firsts.map(column)))
          : h(
              'div.stack',
              h(
                'div.pad',
                labelDepth(h('div.pad-h'), ['Ten training sentences', 'Cat 60% · dog 40%', 'Branch starts after “the”']),
                h(
                  'ul.taught',
                  TAUGHT.map(([t, n]) => h('li', h('span', t.replace(' .', '')), h('span', '× ' + n))),
                ),
              ),
              h(
                'div.pick',
                firsts.map((w) =>
                  UI.btn(w + ' ' + fmt(paths[w][0].p), () => {
                    picked = w;
                    draw();
                    next.focus({ preventScroll: true });
                  }),
                ),
              ),
            ),
      );
      if (picked && k > 1) UI.trace(out.querySelector('.lead .node:last-child') ?? out);
      next.disabled = !picked || k >= length();
      again.disabled = !picked;
      const chooseBranch = keep === 2 && at('dog') > at('cat') ? 'dog' : picked;
      let calculation = 'Both branches start from “the”.';
      if (chooseBranch) {
        const branch = paths[chooseBranch];
        const i = Math.min(k, branch.length) - 1;
        const previous = branch[i - 1]?.p ?? 1;
        const current = branch[i].p;
        calculation = `${branch[i].w}: ${previous.toPrecision(4)} × ${(current / previous).toPrecision(4)} ≈ ${current.toPrecision(4)} for the ${chooseBranch} branch.`;
      }
      f.say({
        idea: say(),
        closer: picked
          ? keep === 1
            ? `The ${picked} branch is at ${fmt(at(picked))}.`
            : `Cat branch: ${fmt(at('cat'))}. Dog branch: ${fmt(at('dog'))}.`
          : 'Choose either first word and follow its continuation.',
        full: calculation,
      });
    };

    const next = UI.btn(
      'Next word',
      () => {
        k++;
        draw();
      },
      'go sm',
    );
    const again = UI.btn(
      'Start again',
      () => {
        picked = null;
        k = 1;
        draw();
      },
      'ghost sm',
    );
    const seg = UI.seg<number>(
      [
        [1, 'Keep 1 sentence'],
        [2, 'Keep 2'],
      ],
      keep,
      (v) => {
        keep = v;
        k = 1;
        draw();
      },
      { label: 'Sentences to keep' },
    );
    UI.add(f.body, [h('div.stack', seg, h('div.row', next, again))]);
    f.side.appendChild(out);
    draw();
  },
});
