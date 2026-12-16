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
          cls: n === 0 ? 'hot' : '',
        })),
      );
      f.say(
        T <= 0.5
          ? '<b>Cold.</b> The favourite takes nearly everything. Safe and predictable: the cat sits on the mat every single time.'
          : T < 1.3
            ? '<b>Neutral.</b> At temperature 1 the dice follow the chances exactly as the model learned them.'
            : '<b>Hot.</b> The gaps shrink and unlikely words get a real chance. More surprising, and more often wrong.',
      );
    };

    const roll = (): void => {
      const p = LM.softmax(z, T);
      const rolls = Array.from({ length: 20 }, () => LM.sample(p));
      run?.stop();
      // undo the tween's easing, so the rolls land 40 ms apart
      run = UI.tween(host, 800, (t) => show(rolls.slice(0, Math.max(1, Math.round((1 - Math.cbrt(1 - t)) * 20)))));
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
      // keep words, most likely first, until their chances add up to P
      let cum = 0;
      let n = 0;
      while (n < top.length && cum < P - 1e-9) {
        cum += top[n].p;
        n++;
      }
      // nine rows are shown; the line sweeps to its new place and rows switch as it passes
      const paint = (m: number): void =>
        bars.set(
          top.slice(0, 9).map((x, i) => ({
            t: x.w,
            p: x.p,
            v: i < m ? pct(x.p / cum) : 'cut',
            cls: i < m ? 'hot' : 'off',
          })),
          { max: top[0].p * 1.25 },
        );
      const from = at;
      const move = (m: number): void => {
        at = m;
        paint(m);
        bars.el.style.setProperty('--cut', String(Math.min(m, 9)));
        bars.el.classList.toggle('all', m >= 9);
      };
      run?.stop();
      if (from < 0) move(n);
      else run = UI.tween(host, 350, (t) => move(Math.round(from + (n - from) * t)));
      f.say(
        (from < 0 ? 'After “the” come seven animals and people, then a tail of unlikely starts. ' : '') +
          'Keep the likeliest words until they add up to <b>' +
          Math.round(P * 100) +
          '%</b>: <b>' +
          n +
          '</b> ' +
          (n === 1 ? 'word' : 'words') +
          ' here. The dice roll among these only.',
      );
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
      temps.forEach((t, i) => {
        const lines: string[] = [];
        for (let n = 0; n < 2; n++) {
          const ids = M.write([], 9, { temp: t.temp, stop: true });
          lines.push(
            ids
              .map((c) => LM.vocab[c])
              .join(' ')
              .replace(' .', '.'),
          );
        }
        set(
          pads[i],
          lines.map((l) => h('div', l)),
        );
      });
      f.say(
        'Cold repeats the safest sentence. Neutral sounds like its library. Hot starts to say things no story ever said, ' +
          'and sometimes loses the thread of the sentence altogether.',
      );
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
    const dot = ch.dot(at, words(at));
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
        h('div', h('b', MX.entropy(p).toFixed(2)), h('span', 'entropy H')),
      );
      glide?.stop();
      const from = at;
      if (from !== T)
        glide = UI.tween(host, 300, (x) => {
          at = from + (T - from) * x;
          dot.setAttribute('cx', String(ch.sx(at)));
          dot.setAttribute('cy', String(ch.sy(words(at))));
        });
      f.say(
        'At temperature <b>' +
          T.toFixed(1) +
          '</b> the model is torn between about <b>' +
          n +
          '</b> words, and mat has <b>' +
          mat +
          '</b>. ' +
          (T < 0.95
            ? 'Colder: fewer real choices.'
            : T > 1.05
              ? 'Hotter: more words are in play.'
              : 'This is the model as it was trained.'),
      );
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
        'div.path' + (lead ? '.lead' : '.behind'),
        h('h4', !followed ? 'dropped' : keep === 1 ? (done ? 'finished' : 'your path') : lead ? 'leading' : 'behind'),
        paths[w].slice(0, followed ? k : 1).map((n) => h('div.node', h('span', n.w), h('span', fmt(n.p)))),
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
        return `After dog, the model is certain of every word. The sentence so far keeps its whole ${b(fmt(at('dog')))}.`;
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
      return `Here the model is certain, so the sentence so far stays at ${b(fmt(at('cat')))}.`;
    };

    const draw = (): void => {
      set(
        out,
        picked
          ? h('div.paths', firsts.map(column))
          : h(
              'div.stack',
              h(
                'div.pad',
                h('div.pad-h', 'A model taught ten sentences'),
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
                  }),
                ),
              ),
            ),
      );
      next.disabled = !picked || k >= length();
      again.disabled = !picked;
      f.say(say());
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
