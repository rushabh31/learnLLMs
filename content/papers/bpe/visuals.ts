import { h, set, UI } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { contributions, end, join, matches, measured, read, train, type Pair, type Rule } from './model';
import './figures.css';

const wording = ([a, b]: Pair): string => `${a} + ${b}`;
const row = (tiles: string[], pair?: Pair, arrivals?: Pair): HTMLElement =>
  h(
    'div.bpe-tiles',
    ...tiles.map((tile, i) =>
      h(
        'span.bpe-tile',
        {
          cls: [
            tile.endsWith(end) ? 'bpe-end' : '',
            matches(tiles, i, pair) || matches(tiles, i - 1, pair) ? 'bpe-pair' : '',
            arrivals?.join('') === tile ? 'bpe-arrive' : '',
          ].join(' '),
          'aria-label': tile.includes(end) ? tile.replace(end, ' word end').trim() : null,
        },
        arrivals?.join('') === tile ? arrivals.map((part) => h('span.bpe-join-part', part)) : tile,
      ),
    ),
  );

const rail = (rules: readonly Rule[], cursor = -1, arrival = -1): HTMLElement =>
  h(
    'div.bpe-rail',
    h('strong', 'Rules'),
    rules.length
      ? rules.map(({ pair }, i) =>
          h('span', { cls: i === cursor ? 'bpe-pair' : i === arrival ? 'bpe-rule-new' : null }, `${i + 1}. ${wording(pair)}`),
        )
      : h('span', 'No joins yet'),
  );

function guide(host: HTMLElement, last: number, paint: (step: number, advance: boolean) => void) {
  let step = 0;
  let player: ReturnType<typeof UI.loop> | undefined;
  const count = h('strong.bpe-step');
  const stop = (): void => {
    player?.stop();
    player = undefined;
    play.textContent = 'Play';
    update();
  };
  const update = (): void => {
    count.textContent = `Joins tried: ${step} / ${last}`;
    const focused = document.activeElement;
    back.disabled = step === 0;
    next.disabled = play.disabled = step === last;
    if (back.disabled && focused === back) next.focus();
    if (next.disabled && (focused === next || focused === play)) reset.focus();
  };
  const move = (value: number): void => {
    const prior = step;
    step = Math.max(0, Math.min(last, value));
    update();
    paint(step, prior + 1 === step);
  };
  const back = UI.btn(
    'Back',
    () => {
      if (step) {
        stop();
        move(step - 1);
      }
    },
    'sm ghost',
  );
  const next = UI.btn(
    'Next',
    () => {
      if (step < last) {
        stop();
        move(step + 1);
      }
    },
    'sm go',
  );
  const reset = UI.btn(
    'Restart',
    () => {
      stop();
      move(0);
    },
    'sm ghost',
  );
  const play = UI.btn(
    'Play',
    () => {
      if (player?.on) {
        stop();
        return;
      }
      if (step === last) return;
      play.textContent = 'Pause';
      let time = performance.now();
      player = UI.loop(host, () => {
        const now = performance.now();
        if (now - time < 1250) return;
        time = now;
        move(step + 1);
        if (step === last) stop();
      });
      player.stopped = stop;
    },
    'sm ghost',
  );
  update();
  return {
    stop,
    el: h('div.bpe-guide', count, h('div.bpe-buttons', back, next, play, reset)),
    reset: () => {
      stop();
      move(0);
    },
  };
}

function build(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Join letters and the word end ▮' });
  const mathStep = host.closest('.view')?.querySelector('[data-fig="bpe-tally"]')?.closest<HTMLElement>('[data-step]')?.dataset.step;
  const mathLink = mathStep ? ` <a href="#${mathStep}">Work a tally</a>.` : '';
  let lesson = train(2);
  let selected = 0;
  let step = 0;
  const contender = h('select', { 'aria-label': 'Inspect a pair' });
  const diagram = h('div.bpe-diagram');
  const detail = h('div.bpe-detail');
  const carryInspected = (): void => tour.stop();
  const draw = (animate = false): void => {
    const { rows, candidates } = lesson.frames[step];
    const possible = step < lesson.rules.length;
    const winner = possible ? candidates[0] : undefined;
    const inspected = possible ? candidates[selected] : undefined;
    const applied = step > 0 ? lesson.rules[step - 1] : undefined;
    const next = applied?.pair;
    const held = read('caps', lesson.rules.slice(0, step)).at(-1)!;
    const original = diagram.querySelector('.bpe-race-winner')?.getBoundingClientRect();
    const race = h('div.bpe-race');
    const runner = possible ? candidates[1] : undefined;
    if (winner && runner) {
      for (const [index, entry] of [winner, runner].entries()) {
        const segments = contributions(rows, entry.pair).filter(({ total }) => total);
        race.append(
          h(
            'div.bpe-lane',
            { cls: index ? '' : 'bpe-race-winner' },
            h('small', `${index ? 'Runner-up' : 'Next join'} · ${wording(entry.pair)}`),
            h(
              'div.bpe-rungs',
              { 'aria-label': `${entry.count} copies` },
              ...segments.map(({ word, total }) =>
                h('span.bpe-segment', {
                  style: { width: `${(total / winner.count) * 100}%`, '--copies': total },
                  'data-word': word,
                  title: `${word} ×${total}`,
                }),
              ),
            ),
            h('small.depth-closer', `${entry.count} copies`),
            h('small.depth-full', segments.map(({ word, total }) => `${word} ×${total}`).join(' + ')),
          ),
        );
      }
    }
    contender.disabled = !possible;
    set(
      diagram,
      h(
        'div.bpe-corpus',
        ...rows.map(({ word, count, tiles }) =>
          h('div.bpe-row', { 'data-corpus': word }, h('b', `${word} ×${count}`), row(tiles, inspected?.pair, next)),
        ),
      ),
      race,
      rail(lesson.rules.slice(0, step), -1, step - 1),
      h('div.bpe-row', h('b', 'Read caps'), row(held)),
    );
    if (animate) {
      for (const segment of race.querySelectorAll<HTMLElement>('.bpe-segment')) {
        const source = diagram.querySelector(`[data-corpus="${segment.dataset.word}"] .bpe-tiles`)?.getBoundingClientRect();
        const target = segment.getBoundingClientRect();
        if (source)
          UI.tween(host, 450, (t) => {
            segment.style.translate = `${(source.left - target.left) * (1 - t)}px ${(source.top - target.top) * (1 - t)}px`;
            segment.style.opacity = String(t);
          });
      }
      for (const tile of diagram.querySelectorAll<HTMLElement>('.bpe-arrive')) {
        const [left, right] = tile.querySelectorAll<HTMLElement>('.bpe-join-part');
        if (!left || !right) continue;
        UI.tween(host, 400, (t) => {
          left.style.translate = `${-(1 - t) * 0.48}em`;
          right.style.translate = `${(1 - t) * 0.48}em`;
        });
      }
      const rule = diagram.querySelector<HTMLElement>('.bpe-rule-new');
      if (original && rule) {
        const to = rule.getBoundingClientRect();
        UI.tween(host, 420, (t) => {
          rule.style.translate = `${(original.left - to.left) * (1 - t)}px ${(original.top - to.top) * (1 - t)}px`;
        });
      }
    }
    const reduction = applied
      ? h('small.depth-full', `${lesson.frames[step - 1].total} − ${applied.count} joins = ${lesson.frames[step].total} corpus tiles`)
      : null;
    if (winner && inspected) {
      const terms = rows.flatMap(({ tiles, count }) => tiles.flatMap((_, i) => (matches(tiles, i, inspected.pair) ? [count] : [])));
      set(
        detail,
        h('small.depth-closer', `${wording(inspected.pair)}: ${terms.join(' + ')} = ${inspected.count}`),
        h('small.bpe-tallies.depth-full', `${wording(winner.pair)} · ${winner.count}`),
        reduction,
      );
      f.say({
        idea: `Next joins <b>${wording(winner.pair)}</b>, the most frequent pair.${mathLink}`,
        closer: `Take each outlined pair once per copy of its word. The winner appears <b>${winner.count}</b> times.`,
        full: 'First seen wins ties.',
      });
    } else {
      set(detail, h('div.depth-closer', `${lesson.frames[0].total} → ${lesson.frames[step].total} corpus tiles`), reduction);
      f.say('The three-join budget is used up. The ordered rules are ready to read another word.');
    }
  };
  contender.addEventListener('change', () => {
    carryInspected();
    selected = +contender.value;
    draw();
  });
  const tour = guide(host, 3, (value, animate) => {
    step = value;
    selected = 0;
    set(
      contender,
      step === lesson.rules.length
        ? h('option', 'Budget used')
        : lesson.frames[step].candidates.map(({ pair }, i) => h('option', { value: i }, wording(pair))),
    );
    draw(animate);
  });
  f.body.append(
    tour.el,
    h(
      'div.bpe-edit',
      UI.slider({
        label: 'Copies of cap',
        value: 2,
        min: 1,
        max: 9,
        on: (v) => {
          lesson = train(v);
          tour.reset();
        },
      }).el,
      h('label.bpe-inspect', 'Pair', contender),
    ),
  );
  f.side.append(diagram, detail);
  tour.reset();
}

const fixed = train(2).rules;
function apply(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'sketch', do: 'Read a word with the default rules again' });
  const tray = h('div.bpe-diagram');
  let word: string = 'catnap';
  const tour = guide(host, fixed.length, (step, advance) => {
    const frames = read(word, fixed);
    const current = frames[step];
    const applied = fixed[step - 1]?.pair;
    const changed = step > 0 && frames[step - 1].length !== current.length;
    set(
      tray,
      rail(fixed, step - 1),
      h('div.bpe-row', h('b', word), row(current, fixed[step]?.pair, advance && changed ? applied : undefined)),
      h(
        'div.depth-closer',
        'Whole-word slot: ',
        word === 'catnap' || word === 'caps' ? 'unknown' : word,
        h('div', `Tiles: ${current.join(' | ')}`),
      ),
      h(
        'div.depth-full',
        `Training counts pick joins. Reading checks these ${fixed.length} rules in order.`,
        h('div', `Join spellings and remove ▮ → ${current.join('').replace(end, '')}`),
      ),
    );
    const action =
      step === 0
        ? 'Start with letters and the word-end tile ▮.'
        : `Rule ${step} (${wording(applied)}) ${changed ? 'joined neighbours' : 'found no match and was skipped'}.`;
    f.say({
      idea: action,
      closer: `${word} needs <b>${current.length}</b> tiles here. ${action}`,
      full: `${action} In a spelling, ▮ can match only at the end.`,
    });
  });
  const choices = h('div.bpe-buttons');
  const buttons = ['catnap', 'cat', 'cats', 'caps'].map((name) =>
    UI.btn(
      name,
      () => {
        word = name;
        buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.textContent === word)));
        tour.reset();
      },
      'sm ghost',
    ),
  );
  buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.textContent === word)));
  choices.append(...buttons);
  f.body.append(choices, tour.el);
  f.side.append(tray);
  tour.reset();
}

function results(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Published results', do: 'Compare the dictionary and joint BPE' });
  const plot = h('div.bpe-diagram');
  const modes = ['rare', 'unseen', 'bleu'] as const;
  const draw = (mode: (typeof modes)[number]): void => {
    const { unit, sample, values } = measured[mode];
    const delta = values[1] - values[0];
    set(
      plot,
      h('strong', unit),
      ...values.map((n, i) => {
        const line = h('span.bpe-measure');
        line.style.width = `${n}%`;
        return h('div.bpe-plot-row', h('div', i === 0 ? 'WDict' : 'BPE-J90k', h('b', n.toFixed(1))), h('div.bpe-track', line));
      }),
      h('div.bpe-scale', h('span', '0'), h('span', '100')),
      h(
        'div.bpe-gap.depth-closer',
        { 'aria-hidden': 'true' },
        h('span', { style: { left: `${Math.min(...values)}%`, width: `${Math.abs(delta)}%` } }),
      ),
      h('strong.depth-closer', `${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)} ${mode === 'bleu' ? 'BLEU' : 'percentage points'}`),
      h(
        'div.depth-full',
        `${values[1].toFixed(1)} − ${values[0].toFixed(1)} = ${delta.toFixed(1).replace('-', '−')}`,
        h('div', sample),
        h('div', 'English → German · newstest2015'),
      ),
    );
    const action =
      mode === 'bleu'
        ? 'BLEU scores the whole test set.'
        : `Joint BPE scored ${delta > 0 ? 'higher on rare words' : 'lower on unseen words'}.`;
    f.say({
      idea: action,
      closer: `${action} Compare each result to the same WDict baseline for this metric.`,
      full: 'Source: Table 2. Each value comes from an eight-model ensemble.',
    });
  };
  const buttons = modes.map((mode) =>
    UI.btn(
      measured[mode].label,
      () => {
        buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.textContent === measured[mode].label)));
        draw(mode);
      },
      'sm ghost',
    ),
  );
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === 0)));
  buttons[2].classList.add('depth-full');
  f.body.append(h('div.bpe-buttons', ...buttons));
  f.side.append(plot);
  draw('rare');
}

function budget(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Set a merge budget and compare tile counts' });
  const { frames, rules } = train(2);
  const box = h('div.bpe-diagram');
  const draw = (step: number): void => {
    const held = read('catnap', rules.slice(0, step)).at(-1)!;
    set(
      box,
      ...frames[step].rows.map(({ word, count, tiles }, i) =>
        h(
          'div.bpe-budget-row',
          h('b', `${word} ×${count}`),
          row(tiles, undefined, rules[step - 1]?.pair),
          h('span.depth-closer', `${frames[0].rows[i].tiles.length} → ${tiles.length}`),
        ),
      ),
      h('strong', `${frames[0].total} → ${frames[step].total} tiles in corpus`),
      h(
        'div.depth-closer',
        step === 0 ? 'Count each row’s tiles.' : `Last join saved ${frames[step - 1].total - frames[step].total} tiles.`,
      ),
      h(
        'div.depth-full',
        `${frames[step].rows.map(({ count, tiles }) => `${count}×${tiles.length}`).join(' + ')} = ${frames[step].total}`,
        h('div.bpe-row', h('b', 'catnap'), row(held)),
      ),
    );
    f.say({
      idea: `The held-out “catnap” takes <b>${held.length}</b> tiles.`,
      closer: `The corpus saved <b>${frames[0].total - frames[step].total}</b> tiles. “Catnap” takes ${held.length} tiles and is outside that tally.`,
      full: 'Multiply each word’s tile count by its number of copies, then add across the corpus.',
    });
  };
  f.body.append(UI.slider({ label: 'Merge budget', min: 0, max: 3, value: 0, on: draw }).el);
  f.side.append(box);
  draw(0);
}

function tally(host: HTMLElement): void {
  const f = UI.fig(host, { tag: 'Real maths', do: 'Pick two neighbours and count the copies' });
  const box = h('div.bpe-diagram');
  const { frames, rules } = train(2);
  const pairs = [
    ['c', 'a'],
    ['a', 't'],
    ['a', 'a'],
    ['ca', 't'],
  ] as const;
  let choice = 0;
  let joined = false;
  function draw(): void {
    const overlap = choice === 2;
    const pair = pairs[choice];
    const rows = overlap ? [{ word: 'aaa', tiles: ['a', 'a', 'a', end], count: 1 }] : frames[Number(joined)].rows;
    const terms = contributions(rows, pair);
    const total = terms.reduce((sum, term) => sum + term.total, 0);
    set(
      box,
      ...terms.map(({ word, count, tiles, hits, total }) =>
        h(
          'div.bpe-diagram',
          h('div.bpe-budget-row', h('b', word), row(tiles, pair), h('span.depth-closer', `${hits} × ${count} = ${total}`)),
          overlap ? h('div.bpe-brackets', h('span', 'Slots 1–2'), h('span', 'Slots 2–3')) : null,
        ),
      ),
      h('strong', `${wording(pair)} · ${total} hits across copies`),
      h('div.depth-full', `C(a, b) = ${terms.map((term) => term.total).join(' + ')} = ${total}`),
      overlap ? h('div.bpe-row', h('b', 'Join left'), row(join(rows[0].tiles, pair), undefined, pair)) : null,
      !overlap && joined ? rail(rules.slice(0, 1)) : null,
    );
    apply.disabled = joined || overlap;
    reset.disabled = !joined && choice === 0;
    const action = overlap
      ? 'Two hits share the middle a. Join once and save one tile.'
      : joined
        ? 'The first rule joined c and a. Look for ca beside t now.'
        : 'Count touching tiles across all copies of each word.';
    f.say({
      idea: action,
      closer: 'Each row counts hits in one word, then multiplies by its copies.',
      full: 'C(a, b) adds those contributions across words. A hit never crosses a word boundary.',
    });
  }
  const pick = UI.seg(
    [
      [0, 'c + a'],
      [1, 'a + t'],
      [2, 'a + a'],
      [3, 'ca + t'],
    ],
    choice,
    (v) => {
      choice = v;
      draw();
    },
    { label: 'Neighbour pair', wrap: true },
  );
  const apply = UI.btn(
    'Join c + a',
    () => {
      joined = true;
      draw();
      if (document.activeElement === apply || document.activeElement === document.body) reset.focus();
    },
    'sm go',
  );
  const reset = UI.btn(
    'Reset',
    () => {
      joined = false;
      choice = 0;
      pick.setValue(choice);
      draw();
      if (document.activeElement === reset || document.activeElement === document.body) apply.focus();
    },
    'sm ghost',
  );
  f.body.append(pick, h('div.bpe-buttons', apply, reset));
  f.side.append(box);
  draw();
}

export default defineVisuals({
  'bpe-case': build,
  'bpe-read': apply,
  'bpe-results': results,
  'bpe-budget': budget,
  'bpe-tally': tally,
});
