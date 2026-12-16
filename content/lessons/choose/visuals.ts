/* Visuals for the lesson "choose" (choosing the next word: temperature, top-p, and what they do to stories). */
import * as LM from '@/model/engine';
import { UI, h, set, pct } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model } from '@/visuals/shared';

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
    const bx = h('div.mt2');
    const bars = UI.bars(bx, { lw: '4.2em' });
    const tally = h('div.row.mt');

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
      const count: Record<string, number> = {};
      for (let i = 0; i < 20; i++) {
        const w = LM.vocab[LM.sample(p)];
        count[w] = (count[w] || 0) + 1;
      }
      set(
        tally,
        Object.keys(count)
          .sort((a, b) => count[b] - count[a])
          .map((w) =>
            h(
              'span.chip',
              {
                style: {
                  display: 'inline-flex',
                  'align-items': 'center',
                },
              },
              w + ' ×' + count[w],
            ),
          ),
      );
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
        set(tally);
        draw();
      },
    });
    UI.add(f.body, [UI.toks(ctx, { blank: '?' }), h('div.mt2', sl.el), bx, h('div.row.mt', UI.btn('Roll 20 times', roll, 'go')), tally]);
    draw();
  },

  topp: (host) => {
    const f = UI.fig(host, {
      do: 'Cut off the unlikely tail',
      tag: 'real',
    });
    const M = model();
    const fw = M.forward(LM.context('the'));
    const p = fw.probs[fw.T - 1];
    const top = LM.top(p, 10);
    let P = 0.9;
    const bx = h('div.mt2');
    const bars = UI.bars(bx, { lw: '4.2em' });

    const draw = (): void => {
      // keep words, most likely first, until their chances add up to P
      let cum = 0;
      let n = 0;
      while (n < top.length && cum < P - 1e-9) {
        cum += top[n].p;
        n++;
      }
      bars.set(
        top.map((x, i) => ({
          t: x.w,
          p: x.p,
          v: i < n ? pct(x.p / cum) : 'cut',
          cls: i < n ? 'hot' : 'off',
        })),
        { max: top[0].p * 1.25 },
      );
      f.say(
        'Keep the most likely words until their chances add up to <b>' +
          Math.round(P * 100) +
          '%</b>. That is <b>' +
          n +
          '</b> ' +
          (n === 1 ? 'word' : 'words') +
          ' here. Everything else is cut, and the dice are rolled among the keepers only. ' +
          'This lets you run hot without the truly silly picks.',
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
    UI.add(f.body, [
      UI.toks(['the'], { blank: '?' }),
      h('p.note.mt', 'The first word after “the”: seven animals and people, then a tail of unlikely starts.'),
      h('div.mt', sl.el),
      bx,
    ]);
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
    const pads = temps.map(() =>
      h('div.story', {
        style: {
          'font-size': '15px',
          'min-height': '5.2em',
        },
      }),
    );

    const write = (): void => {
      temps.forEach((t, i) => {
        const lines: string[] = [];
        for (let n = 0; n < 3; n++) {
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
        'div.stack',
        temps.map((t, i) => h('div.pad', h('div.pad-h', t.title), pads[i])),
      ),
      h('div.row.mt', UI.btn('Write again', write, 'go')),
    ]);
    write();
  },
});
