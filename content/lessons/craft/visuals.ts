/**
 * Visuals for the lesson "craft" (Making examples). All the numbers come from recipe.ts, which the unit test runs too.
 */
import * as LM from '@/model/engine';
import { UI, h, pct, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model, words } from '@/visuals/shared';
import './figures.css';
import { N, PUPIL, TEACH_SEED, atLeastOne, diet, distinct, pupil, teach, valid, type Diet } from './recipe';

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
    const list = h('div.proof-sheet');
    const inspect = h('p.proof-sample');
    const proof = h('div.proof-cells', { role: 'group', 'aria-label': 'Generated sentences' });
    list.append(proof, inspect);
    const sample = h('p.note', 'Write 20 to fill the proof sheet.');
    list.append(sample);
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
      set(
        st,
        h('div', h('b', ok), h('span', 'in library'), h('span.depth-full', 'Exact match')),
        h('div', h('b', kinds), h('span', 'different'), h('span.depth-closer', 'Counted once')),
      );
    };

    function write(): void {
      const usedSeed = seed++;
      const usedTemp = temp;
      const said = teach(usedTemp, COUNT, usedSeed);
      const entries = said.map((s, i) => {
        const inLibrary = valid(s);
        const repeat = said.indexOf(s) < i;
        const labels = [inLibrary ? 'in library' : 'outside library', repeat ? 'repeat' : 'first instance'];
        return h(
          'button',
          {
            type: 'button',
            'aria-label': 'Sentence ' + (i + 1) + ', ' + labels.join(', '),
            'aria-pressed': 'false',
            onclick: () => {
              entries.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
              inspect.textContent = i + 1 + '. “' + s.replace(' .', '.') + '” · ' + labels.join(' · ');
              UI.trace(inspect);
            },
          },
          String(i + 1),
          repeat ? h('small.depth-closer', { 'aria-hidden': 'true' }, '↺' + (said.indexOf(s) + 1)) : null,
          h('small.depth-full', { 'aria-hidden': 'true' }, inLibrary ? '✓' : '×'),
        );
      });
      set(proof, entries);
      entries[0].click();
      const ok = said.filter(valid).length;
      const kinds = distinct(said);
      tiles(ok, kinds);
      set(
        sample,
        'Temperature ' + usedTemp.toFixed(1),
        h('span.depth-closer', ' · ↺ earlier sentence'),
        h('span.depth-full', ' · ✓ exact match'),
      );
      views.querySelectorAll<HTMLButtonElement>(':scope > .seg button')[1]?.click();
      f.say({
        idea: kinds === COUNT ? 'Every sentence is distinct.' : COUNT - kinds + ' of 20 repeat an earlier sentence.',
        closer: kinds + ' distinct sentences. ' + ok + ' of 20 were in the library.',
        full: 'Seed ' + usedSeed + ', temperature ' + usedTemp.toFixed(1) + '. ' + ok + ' exact library matches in 20 draws.',
      });
    }

    f.body.appendChild(views);
    tiles('—', '—');
    for (let i = 1; i <= COUNT; i++) proof.append(h('span', i));
    f.say({
      idea: 'Set the temperature and write 20 sentences.',
      closer: 'Compare distinct sentences with exact library matches.',
      full: 'The checker tests exact library membership. Each run uses a fresh seed.',
    });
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

    const draw = (): void => {
      const d = diet(kind);
      const m = running ?? trained.get(kind) ?? fresh;
      const generated = kind === 'best' ? 4 * N : N;
      const trainable = d.filter((s) => s.endsWith('.') && s.split(' ').length <= LM.T).length;
      set(
        st,
        h('div.depth-full', h('b', generated), h('span', 'generated')),
        h('div', h('b', d.length), h('span', 'kept')),
        h('div.depth-closer', h('b', trainable), h('span', 'trainable')),
      );
      const p = m.next(CAT);
      bars.set(UI.topItems(p, 4, trained.has(kind) && !running ? LM.top(p, 1)[0].w : null));
      loss.textContent = running ? '…' : m.loss(lib).toFixed(2);
      go.disabled = !!running || trained.has(kind);
      go.textContent = running ? 'Training…' : trained.has(kind) ? 'Trained' : 'Train the pupil';
      const top = LM.top(p, 1)[0];
      const result = trained.has(kind)
        ? 'The pupil leads with “' + top.w + '” at ' + pct(top.p) + '.'
        : 'Train the pupil to compare next-token chances.';
      const gap = m.loss(lib) - Number(own);
      f.say({
        idea: running ? steps + ' of ' + PUPIL.steps + ' nudges.' : result,
        closer:
          distinct(d) +
          ' distinct kept rows. Pupil library loss ' +
          m.loss(lib).toFixed(2) +
          ', teacher ' +
          own +
          ' (gap ' +
          gap.toFixed(2) +
          ').',
        full:
          generated +
          ' generated → ' +
          d.length +
          ' kept → ' +
          trainable +
          ' complete, fitting rows.' +
          (kind === 'best' ? ' Four tries per kept example.' : ''),
      });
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
      h('div.loss', h('span', loss, ' pupil’s loss'), h('span.note.depth-full', `teacher: ${own}`)),
    ]);
    draw();
  },

  /* One question and answer, rewritten three ways. */
  'craft-grow': (host) => {
    const f = UI.fig(host, { do: 'Tap a change and watch the example grow', tag: 'sketch' });
    const on = new Set<Grow>();
    const q = h('p');
    const a = h('p');
    const rule = h('p.note.depth-full');
    const anchor = h('p.note', 'Plain: Where will the cat sit? → On the mat.');
    const draw = (): void => {
      const [ask, answer] = grown(on);
      const put = (el: HTMLElement, line: string, terms: RegExp): void => {
        set(
          el,
          line.split(terms).map((part, i) => (i % 2 ? h('mark', part) : part)),
        );
      };
      put(q, ask, /(The dog took the mat\. The sofa is wet\.|I am five and I just got a kitten\.)/);
      put(a, answer, /(the chair|The mat is taken\.|The sofa is wet\.|Cats like a soft place\.|your kitten)/i);
      const changed = a.querySelector('mark');
      if (changed) UI.trace(changed);
      rule.textContent = on.has('harder') ? 'Rule: exclude mat and sofa.' : 'Rule: answer names a place.';
      f.say({
        idea: on.size ? 'The marked words show changes in the example.' : 'The plain example asks for one place.',
        closer: on.has('harder')
          ? 'The mat and sofa are ruled out.'
          : on.has('voice')
            ? 'The asker describes a kitten.'
            : on.has('working')
              ? 'The answer now includes steps.'
              : 'Choose a change to alter the question and answer.',
        full: on.has('harder')
          ? 'A rule can check that the answer avoids mat and sofa. It cannot verify a real cat’s choice.'
          : 'A checker can test required answer fragments or formatting.',
      });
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
          },
        },
        label,
      );
      return e;
    };
    UI.add(f.body, [
      h('div.stack', chip('harder', 'Make it harder'), chip('voice', 'Give the asker a voice'), chip('working', 'Show the working')),
    ]);
    f.side.appendChild(h('div.pad.qa', anchor, h('div.pad-h', 'Question'), q, h('div.pad-h', 'Answer'), a, rule));
    draw();
  },

  /* The chance that at least one of n tries passes the checker. */
  'craft-yield': (host) => {
    const f = UI.fig(host, { do: 'Change how many the teacher writes for each one kept', tag: 'Real maths' });
    let n = 2;
    let p = Math.round((diet('checked').length / N) * 100);
    const bx = h('div');
    const goodBand = h('i.yield-good');
    const nextBand = h('i.yield-next.depth-closer');
    const labels = h('p.note');
    bx.append(h('div.yield-strip', goodBand, nextBand), labels);
    const draw = (): void => {
      const good = atLeastOne(p / 100, n);
      const more = atLeastOne(p / 100, n + 1) - good;
      goodBand.style.width = 100 * good + '%';
      nextBand.style.left = 100 * good + '%';
      nextBand.style.width = 100 * more + '%';
      set(
        labels,
        'Pass ' + pct(good) + ' · all fail ' + pct(1 - good),
        h('span.depth-full', ' · next +' + (100 * more).toFixed(1) + ' pp'),
      );
      f.say({
        idea: 'With ' + n + ' draws, at least one passes ' + pct(good) + ' of the time.',
        closer: 'One more draw adds ' + (100 * more).toFixed(1) + ' percentage points.',
        full: '1 − (1 − ' + (p / 100).toFixed(2) + ')^' + n + ' ≈ ' + pct(good) + ', for independent draws at the same chance.',
      });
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
