/**
 * Visuals for the lesson "craft" (Making examples). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model, words } from '@/visuals/shared';
import './figures.css';
import { N, PUPIL, TEACH_SEED, WILD, atLeastOne, diet, distinct, pupil, teach, valid, type Diet } from './recipe';

const b = (x: string | number): string => '<b>' + x + '</b>';

type Grow = 'harder' | 'voice' | 'working';

/** The question and answer for each combination of changes. Invented, which is why the figure is a sketch. */
function grown(on: ReadonlySet<Grow>): [string, string] {
  const hard = on.has('harder');
  const voice = on.has('voice');
  const who = voice ? 'my kitten' : 'the cat';
  const ask = hard ? `The dog took the mat. The sofa is wet. Where will ${who} sit now?` : `Where will ${who} sit?`;
  const place = hard ? 'the chair' : 'the mat';
  const plain = voice ? `Your kitten will likely pick ${place}. Cats like a ${hard ? 'dry' : 'soft'} spot of their own.` : `On ${place}.`;
  const why = hard
    ? 'The mat is taken. The sofa is wet. A cat’s next choices are the chair and the floor. So: '
    : 'Cats like a soft place. The mat is soft, and it is free. So: ';
  const end = voice ? `your kitten will likely pick ${place}.` : `on ${place}.`;
  return [(voice ? 'I am five and I just got a kitten. ' : '') + ask, on.has('working') ? why + end : plain];
}

export default defineVisuals({
  /* The shipped model as a teacher: twenty sentences at a temperature the reader picks. */
  'craft-write': (host) => {
    const f = UI.fig(host, { do: 'Set the temperature and ask for 20 sentences', tag: 'real', cols: '1.7fr 1fr' });
    const COUNT = 20;
    let temp = 1;
    let seed = TEACH_SEED;
    const st = h('div.stat');
    const list = h('ol.said');
    const views = UI.panels([
      [
        'Teacher',
        h(
          'div.stack',
          UI.slider({
            label: 'Temperature',
            min: 0.5,
            max: 2,
            step: 0.1,
            value: temp,
            fmt: (v) => v.toFixed(1),
            lo: 'careful',
            hi: 'wild',
            on: (v) => {
              temp = v;
            },
          }).el,
          h(
            'div.row',
            UI.btn(
              'Write 20',
              () => {
                write();
              },
              'go',
            ),
          ),
          st,
        ),
      ],
      ['Sentences', list],
    ]);
    const tiles = (ok: string | number, kinds: string | number): void => {
      set(st, h('div', h('b', ok), h('span', 'true to the library')), h('div', h('b', kinds), h('span', 'different')));
    };

    function write(): void {
      const said = teach(temp, COUNT, seed++);
      set(
        list,
        said.map((s, i) => {
          const ok = valid(s);
          const tag = !ok ? 'made up' : said.indexOf(s) < i ? 'again' : null;
          return h(ok ? 'li' : 'li.no', h('span', s.replace(' .', '.')), tag ? h('small', tag) : null);
        }),
      );
      const ok = said.filter(valid).length;
      const kinds = distinct(said);
      tiles(ok, kinds);
      views.querySelectorAll<HTMLButtonElement>(':scope > .seg button')[1]?.click();
      const bad = said.filter((s) => !valid(s)).sort((x, y) => x.length - y.length)[0];
      f.say(
        bad
          ? `${b(kinds)} different sentences, ${b(ok)} of ${COUNT} true. Made up: “${b(bad.replace(' .', '.'))}”. ${temp >= 1.5 ? 'A wild teacher has range and makes mistakes.' : ''}`
          : `${b(ok)} of ${COUNT} are true to the library, and ${b(kinds)} are different. ${temp < 1 ? 'A careful teacher repeats itself.' : ''}`,
      );
    }

    f.body.appendChild(views);
    tiles('?', '?');
    f.say('Guess first. How many of the 20 will be true to the library, and how many different?');
  },

  /* Three brand-new models, each trained only on what one teacher wrote. */
  'craft-keep': (host) => {
    const f = UI.fig(host, { do: 'Choose what the pupil reads, then train it', tag: 'real' });
    const CAT = words('cat', 'sat');
    const lib = LM.library();
    const own = model().loss(lib).toFixed(2);
    const fresh = new LM.Model(PUPIL.seed);
    const trained = new Map<Diet, LM.Model>();
    let kind: Diet = 'all';
    let loop: Loop | null = null;
    let steps = 0;
    let running: LM.Model | null = null;
    const st = h('div.stat');
    const barBox = h('div');
    const bars = UI.bars(barBox, { lw: '4.2em' });
    const loss = h('b');

    const say = (m: LM.Model): string => {
      if (running) return `Training the pupil: ${steps} of ${PUPIL.steps} nudges.`;
      if (!trained.has(kind))
        return `A wild teacher, temperature ${WILD}, wrote these. A new pupil will read them and never see the library. Will it learn where the cat sits?`;
      const d = diet(kind);
      const ok = d.filter(valid).length;
      const L = b(m.loss(lib).toFixed(2));
      return kind === 'all'
        ? `The teacher wrote ${b(d.length)} sentences, ${b(d.length - ok)} of them made up. Without ever seeing the library, the pupil gets a loss of ${L} on it. It learned, mistakes included.`
        : kind === 'checked'
          ? `The ${b(d.length)} sentences that are true to the library. The loss falls to ${L}. A simple rule threw out the nonsense, and the pupil is better for it.`
          : `Almost all are correct (${b(ok)}), but only ${b(distinct(d))} are different, against ${distinct(diet('all'))}. The loss is ${L}, worse than not checking at all. The favourites crowded out the variety.`;
    };

    const draw = (): void => {
      const d = diet(kind);
      const m = running ?? trained.get(kind) ?? fresh;
      set(
        st,
        h('div', h('b', d.length), h('span', 'sentences')),
        h('div', h('b', d.filter(valid).length), h('span', 'true')),
        h('div', h('b', distinct(d)), h('span', 'different')),
      );
      const p = m.next(CAT);
      bars.set(UI.topItems(p, 4, trained.has(kind) && !running ? LM.top(p, 1)[0].w : null));
      loss.textContent = running ? '…' : m.loss(lib).toFixed(2);
      go.disabled = !!running || trained.has(kind);
      go.textContent = running ? 'Training…' : trained.has(kind) ? 'Trained' : 'Train the pupil';
      f.say(say(m));
    };

    const go = UI.btn(
      'Train the pupil',
      () => {
        const run = pupil(diet(kind));
        running = run.model;
        steps = 0;
        const work = (): boolean => {
          const t0 = Date.now();
          do run.trainer.step();
          while (run.trainer.steps < PUPIL.steps && (!UI.motion() || Date.now() - t0 < 30));
          steps = run.trainer.steps;
          if (steps >= PUPIL.steps) {
            trained.set(kind, run.model);
            running = null;
          }
          draw();
          return !!running;
        };
        draw();
        if (!UI.motion()) {
          work();
          return;
        }
        loop = UI.loop(host, work);
        loop.stopped = () => {
          running = null;
          draw();
        };
      },
      'go',
    );

    UI.add(f.body, [
      h(
        'div.stack',
        UI.seg<Diet>(
          [
            ['all', 'Everything'],
            ['checked', 'Checked'],
            ['best', 'Best of four'],
          ],
          kind,
          (v) => {
            loop?.stop();
            running = null;
            kind = v;
            draw();
          },
          { wrap: true, label: 'The pupil reads' },
        ),
        st,
        h('div.row', go),
      ),
    ]);
    UI.add(f.side, [
      h('div.pad', h('div.pad-h', 'The pupil, after “the cat sat on the”'), barBox),
      h('div.loss', h('span', loss, ' pupil’s loss'), h('span.note', `the teacher’s own: ${own}`)),
    ]);
    draw();
  },

  /* One question and answer, rewritten three ways. */
  'craft-grow': (host) => {
    const f = UI.fig(host, { do: 'Tap a change and watch the example grow', tag: 'sketch' });
    const on = new Set<Grow>();
    const q = h('p');
    const a = h('p');
    const SAY: Record<Grow, string> = {
      harder: 'Same skill, more steps. Easy examples teach little, so a model is asked to rewrite them harder.',
      voice: 'The same question from a particular person. Many voices make an assistant that copes with many kinds of asker.',
      working:
        'The answer now shows its working. Trained on answers like this, a model learns to reason before it replies, as in the lesson Reasoning.',
    };
    const draw = (): void => {
      const [ask, answer] = grown(on);
      q.textContent = ask;
      a.textContent = answer;
    };
    const chip = (k: Grow, label: string): HTMLButtonElement => {
      const e = h(
        'button.chip',
        {
          type: 'button',
          'aria-pressed': 'false',
          onclick: () => {
            const add = !on.delete(k);
            if (add) on.add(k);
            e.classList.toggle('on', add);
            e.setAttribute('aria-pressed', String(add));
            draw();
            f.say(
              add
                ? SAY[k]
                : on.size
                  ? 'That change is undone. The others stay.'
                  : 'Back to the plain example. It is correct, and it teaches very little.',
            );
          },
        },
        label,
      );
      return e;
    };
    UI.add(f.body, [
      h('div.stack', chip('harder', 'Make it harder'), chip('voice', 'Give the asker a voice'), chip('working', 'Show the working')),
    ]);
    f.side.appendChild(h('div.pad.qa', h('div.pad-h', 'Question'), q, h('div.pad-h', 'Answer'), a));
    draw();
    f.say('A plain example. It is correct, and it teaches very little.');
  },

  /* The chance that at least one of n tries passes the checker. */
  'craft-yield': (host) => {
    const f = UI.fig(host, { do: 'Change how many the teacher writes for each one kept', tag: 'Real maths' });
    let n = 2;
    let p = Math.round((diet('checked').length / N) * 100);
    const bx = h('div');
    const bars = UI.bars(bx, { lw: '7.6em' });
    const draw = (): void => {
      const good = atLeastOne(p / 100, n);
      bars.set([
        { t: 'one is good', p: good },
        { t: 'written', p: n / 8, v: String(n) },
      ]);
      const more = Math.round((atLeastOne(p / 100, n + 1) - good) * 100);
      f.say(
        `If ${b(p + '%')} of sentences are good, writing ${b(n)} gives at least one good one ${b(pct(good))} of the time. ` +
          (more < 2 ? 'One more would add almost nothing.' : `One more would add about ${b(more)} points.`),
      );
    };
    UI.add(f.body, [
      UI.slider({
        label: 'Written for each one kept',
        min: 1,
        max: 8,
        step: 1,
        value: n,
        on: (v) => {
          n = v;
          draw();
        },
      }).el,
      UI.slider({
        label: 'Chance one is good',
        min: 10,
        max: 95,
        step: 1,
        value: p,
        fmt: (v) => v + '%',
        on: (v) => {
          p = v;
          draw();
        },
      }).el,
    ]);
    f.side.appendChild(bx);
    draw();
  },
});
