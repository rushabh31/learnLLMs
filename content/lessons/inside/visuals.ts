/* Visuals for the lesson "inside" (the whole trip through the model, stacked blocks, and where the numbers live). */
import * as LM from '@/model/engine';
import { UI, h, s, set, pct, type VecRole, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import './figures.css';
import * as MX from '@/visuals/maths';
import { model, words, q, label, subjHead, subjChips } from '@/visuals/shared';

/** One stop on the trip through the model. */
interface Stop {
  title: string;
  note: string;
}

/** Published sizes of one model. */
interface ModelSize {
  name: string;
  blocks: number;
  /** numbers per token (vector size) */
  width: number;
  /** attention heads per block */
  heads: number;
  /** numbers in the whole model */
  params: number;
  say: string;
}

type ModelKey = 'ours' | 'gpt2' | 'gpt3' | 'llama';

/** One part of our model and the numbers it holds. */
interface Part {
  name: string;
  count: number;
  color: string;
  text: string;
}

export default defineVisuals({
  trip: (host) => {
    const f = UI.fig(host, {
      do: 'Follow the sentence through the model',
      tag: 'real',
    });
    const M = model();
    const sh = subjHead();
    let sub = 'cat';
    let k = 0;
    const stops: Stop[] = [
      { title: 'Cut into tokens', note: 'Text becomes numbered pieces' },
      { title: 'Look up vectors', note: 'Meaning plus position' },
      { title: 'Attention', note: 'Each word looks back' },
      { title: 'Thinking layer', note: '32 switches sharpen the mix' },
      { title: 'Score every word', note: '43 chances come out' },
    ];
    const cap = h('div.cap');
    const detail = h('div.pad');
    const guess = h('div.pad');
    const gb = h('div');
    const bars = UI.bars(gb, { lw: '4.2em' });
    const gh = h('div.pad-h');
    const wait = h('p.note', 'No guess yet. There is nothing to read until the tokens have vectors.');
    UI.add(guess, [gh, wait, gb]);

    const draw = (): void => {
      const w = words(sub, 'sat');
      const ids = LM.context(w);
      const fw = M.forward(ids);
      const r = fw.T - 1;
      const ws = ids.map(label);
      const best = LM.top(fw.probs[r], 1)[0].w;
      pips.forEach((b, i) => {
        b.classList.toggle('on', i === k);
        b.setAttribute('aria-pressed', String(i === k));
      });
      set(cap, h('b', k + 1 + '. ' + stops[k].title), h('small', stops[k].note));
      back.disabled = k === 0;
      next.disabled = k === stops.length - 1;
      detail.dataset.k = String(k);
      const stage = k === 1 ? fw.x0[r] : k === 2 ? fw.x1[r] : fw.x2[r];
      const p = k === 0 ? null : k >= 3 ? fw.probs[r] : LM.softmax(M.readout(stage));
      const max = Math.max(...Array.from(fw.x2[r], Math.abs));
      const strip = (v: ArrayLike<number>, role: VecRole): HTMLDivElement =>
        UI.vrow('the', UI.vec(Array.from(v), role, { max }), { small: 'last word' });

      if (k === 0) {
        set(detail, h('div.pad-h', 'Tokens'), UI.toks(ws.slice(1), { sub: ids.slice(1) }));
      } else if (k === 1) {
        set(
          detail,
          h('div.pad-h', 'Vector of the last word'),
          strip(fw.x0[r], 'x'),
          h('p.note.mt', 'Row for “the” plus the stamp for place 5. Nothing about the ' + sub + ' yet.'),
        );
      } else if (k === 2) {
        set(
          detail,
          h('div.pad-h', 'Where the last word looks'),
          UI.toks(ws, {
            attn: Array.from(fw.att[sh][r]),
            sub: ws.map((_, i) => pct(fw.att[sh][r][i])),
          }),
          h('div.mt'),
          strip(fw.x1[r], 'z'),
          h('p.note.mt', 'Same vector, after the blend from ' + sub + ' was added.'),
        );
      } else if (k === 3) {
        const hv = Array.from(fw.h[r]);
        const hm = Math.max(...hv);
        const on = hv.filter((v) => v > 0).length;
        set(
          detail,
          h('div.pad-h', h('span', 'Switches'), h('b', on + ' of 32 on')),
          h(
            'div.neurons',
            hv.map((v) => h('i', { style: { '--o': (0.08 + (0.92 * v) / hm).toFixed(2) } })),
          ),
          h('div.mt'),
          strip(fw.x2[r], 'ink'),
          h('p.note.mt', 'The finished vector for the last word.'),
        );
      } else {
        // the output table U, flattened: one column of 16 numbers per word
        const U = Array.from(M.w.subarray(M.off.U, M.off.U + LM.D * LM.V));
        set(
          detail,
          h('div.pad-h', 'Compare with each word’s row'),
          ['mat', 'sofa', 'rug'].map((x) => {
            const row = U.filter((_, i) => i % LM.V === LM.id[x]);
            return UI.vrow(x, UI.vec(row, 'ink'), { after: pct(fw.probs[r][LM.id[x]]) });
          }),
          h('p.note.mt', 'The better a word’s row lines up with the finished vector, the bigger its chance.'),
        );
      }

      gh.textContent = k === 0 ? 'The guess so far' : k < 3 ? 'If we read off a guess right here' : 'The guess';
      gb.hidden = k === 0;
      wait.hidden = k !== 0;
      if (p) bars.set(UI.topItems(p, 5, k >= 2 ? best : null, [best]));
      const pm = p ? pct(p[LM.id[best]]) : '';
      f.say(
        k === 0
          ? 'Five tokens go in. From this point on, the model only handles numbers.'
          : k === 1
            ? 'Before any looking back, a guess would be <b>' +
              best +
              ' ' +
              pm +
              '</b>: every place the model knows is about equally likely.'
            : k === 2
              ? 'Attention copied the news about the <b>' +
                sub +
                '</b> into the last word. Now the guess is <b>' +
                best +
                ' ' +
                pm +
                '</b>.'
              : k === 3
                ? 'The thinking layer turns that mix into a decision: <b>' +
                  best +
                  ' ' +
                  pm +
                  '</b>. Different animals switch on different switches.'
                : 'Softmax turns the 43 matches into chances: <b>' +
                  best +
                  ' ' +
                  pm +
                  '</b>, the number you have seen since the first lesson.',
      );
    };

    const go = (i: number): void => {
      k = i;
      draw();
    };
    let run: Loop | null = null;
    const pause = (): void => {
      run?.stop();
      run = null;
      play.textContent = 'Play the trip';
    };
    const wait1 = (): void => {
      run = UI.tween(
        host,
        1200,
        () => {},
        () => {
          if (!UI.active(host)) return pause();
          go(k + 1);
          if (k === stops.length - 1) pause();
          else wait1();
        },
      );
    };
    const pips = stops.map((st, i) =>
      h(
        'button.pip',
        {
          type: 'button',
          'aria-label': i + 1 + '. ' + st.title,
          onclick: () => {
            pause();
            go(i);
          },
        },
        i + 1,
      ),
    );
    const back = UI.btn(
      'Back',
      () => {
        pause();
        go(k - 1);
      },
      'ghost sm',
    );
    const next = UI.btn(
      'Next',
      () => {
        pause();
        go(k + 1);
      },
      'sm',
    );
    const play = UI.btn(
      'Play the trip',
      () => {
        // with reduced motion nothing moves by itself: one press, one stop
        if (!UI.motion()) return go((k + 1) % stops.length);
        if (run) return pause();
        if (k === stops.length - 1) go(0);
        play.textContent = 'Pause';
        wait1();
      },
      'go sm',
    );

    const chips = subjChips(sub, (v) => {
      sub = v;
      draw();
    });
    UI.add(f.body, [chips, h('div.steps.mt', back, h('div.pips', pips), next), h('div.now.mt', cap, play)]);
    f.side.appendChild(
      UI.panels(
        [
          ['This stop', detail],
          ['The guess', guess],
        ],
        { label: 'What to show' },
      ),
    );
    draw();
  },

  stack: (host) => {
    const f = UI.fig(host, {
      do: 'Real models repeat the block many times',
      tag: 'Published sizes',
    });
    const data: Record<ModelKey, ModelSize> = {
      ours: {
        name: 'Ours',
        blocks: 1,
        width: 16,
        heads: 2,
        params: 3643,
        say: 'One block is enough for cats and mats.',
      },
      gpt2: {
        name: 'GPT-2 small, 2019',
        blocks: 12,
        width: 768,
        heads: 12,
        params: 124e6,
        say: 'Twelve rounds of looking back and thinking. Enough to write fluent paragraphs.',
      },
      gpt3: {
        name: 'GPT-3, 2020',
        blocks: 96,
        width: 12288,
        heads: 96,
        params: 175e9,
        say: 'Ninety-six rounds, and every word carries 12,288 numbers. Enough to answer questions and write code.',
      },
      llama: {
        name: 'Llama 3.1 405B, 2024',
        blocks: 126,
        width: 16384,
        heads: 128,
        params: 405e9,
        say: 'One hundred and twenty-six rounds. Early blocks tend to handle wording and grammar, later ones meaning and plans.',
      },
    };
    let cur: ModelKey = 'ours';
    const tower = h('div.blocks');
    const st = h('div.stat');

    const draw = (): void => {
      const d = data[cur];
      // draw at most 14 blocks, then say how many there really are
      const n = Math.min(d.blocks, 14);
      set(
        tower,
        h('i.io'),
        Array.from({ length: n }, () => h('i')),
        d.blocks > n ? h('i.more', '… ' + d.blocks + ' blocks') : null,
        h('i.out'),
      );
      // the blocks land one after another, bottom first, all within 600 ms
      const all = Array.from(tower.children as HTMLCollectionOf<HTMLElement>);
      all.forEach((e, i) => e.style.setProperty('--d', Math.round(i * Math.min(30, 500 / all.length)) + 'ms'));
      set(
        st,
        h('div', h('b', d.blocks), h('span', d.blocks === 1 ? 'block' : 'blocks, one after another')),
        h('div', h('b', UI.num(d.width)), h('span', 'numbers per token')),
        h('div', h('b', d.params < 1e6 ? UI.num(d.params) : UI.big(d.params)), h('span', 'numbers in the whole model')),
      );
      f.say(d.say + ' Each block has ' + d.heads + ' attention heads.');
    };

    const modelSeg = UI.seg<ModelKey>(
      [
        ['ours', 'Ours'],
        ['gpt2', 'GPT-2 small'],
        ['gpt3', 'GPT-3'],
        ['llama', 'Llama 3.1'],
      ],
      cur,
      (v) => {
        cur = v;
        tower.classList.add('grow');
        draw();
      },
      { wrap: true, label: 'Model' },
    );
    const key = h(
      'div.key',
      h('span', { style: { '--c': 'var(--x)' } }, 'vectors in'),
      h('span', { style: { '--c': 'var(--z)' } }, 'block'),
      h('span', { style: { '--c': 'var(--ink)' } }, 'scores out'),
    );
    f.body.appendChild(modelSeg);
    f.side.appendChild(h('div.cols', h('div.pad', tower), h('div.stack', st, key)));
    draw();
  },

  halves: (host) => {
    const f = UI.fig(host, { do: 'Tap a word to see what it may look at', tag: 'sketch', say: 'right' });
    type Design = 'both' | 'writer';
    type Row = 'reader' | 'writer';
    const sent = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
    let design: Design = 'both';
    let row: Row = 'reader';
    let sel = 2;
    const rows = h('div.stack');
    const dots = h('div.dots');
    const b = (x: string): string => '<b>' + x + '</b>';
    /** "the, cat and itself" */
    const sees = (i: number): string => (i ? sent.slice(0, i).join(', ') + ' and itself' : 'only itself');

    /** One row of word tiles. `at` is the tapped place (null: none in this row), `upto` the last place it may look at. */
    const line = (r: Row, at: number | null, upto: number): HTMLElement =>
      h(
        'div.half',
        { role: 'group', 'aria-label': r === 'reader' ? 'The reader' : 'The writer' },
        sent.map((w, i) => {
          const state = i === at ? 'sel' : i <= upto ? 'see' : at != null ? 'no' : '';
          const note = state === 'sel' ? 'itself' : state === 'see' ? 'sees' : state === 'no' ? 'not yet' : '';
          return h(
            'button' + (state ? '.' + state : ''),
            {
              type: 'button',
              'aria-pressed': String(i === at),
              onclick: () => {
                row = r;
                sel = i;
                draw();
              },
            },
            w,
            h('small', note),
          );
        }),
      );

    const grid = (square: boolean): SVGSVGElement =>
      s(
        'svg',
        {
          viewBox: '0 0 96 96',
          role: 'img',
          'aria-label': square
            ? 'A full square: every word may look at every word'
            : 'A triangle: each word may look at itself and the words before it',
        },
        sent.map((_, t) =>
          sent.map((__, p) =>
            s('circle', {
              cx: 8 + p * 16,
              cy: 8 + t * 16,
              r: square || p <= t ? 6 : 2,
              fill: !square && p > t ? 'var(--line)' : t === sel ? 'var(--mark)' : 'var(--fill)',
              stroke: t === sel && (square || p <= t) ? 'var(--ink)' : null,
            }),
          ),
        ),
      );

    const draw = (): void => {
      const reading = design === 'both' && row === 'reader';
      set(
        rows,
        design === 'both'
          ? [
              h('div.who', h('span', 'reader'), !reading ? h('span', 'all its notes are open to the writer') : null),
              line('reader', reading ? sel : null, 5),
              h('div.who', h('span', 'writer'), !reading && sel < 5 ? h('span', 'hatched: not written yet') : null),
              line('writer', reading ? null : sel, reading ? -1 : sel),
            ]
          : [h('div.who', h('span', 'writer'), sel < 5 ? h('span', 'hatched: not written yet') : null), line('writer', sel, sel)],
      );
      set(dots, grid(reading), h('span', 'Who may look at whom. One row for each word.'));
      const w = b(sent[sel]);
      f.say(
        reading
          ? sel === 5
            ? `In the reader, ${w} may look at all six words. So may every other word. It reads a finished sentence.`
            : `In the reader, ${w} may look at all six words, mat included. It reads a finished sentence.`
          : design === 'both'
            ? `In the writer, ${w} may look at ${sees(sel)}, and at everything the reader noted.` +
              (sel < 5 ? ' Never ahead: those words are not written yet.' : '')
            : sel === 5
              ? `${w} may look at all six. The last word always sees the most, which is why the guess for the next word is read from its place.`
              : `Writer only. ${w} sees ${sees(sel)}. This is our model: the question and the answer are one line of text.`,
      );
    };

    const seg = UI.seg<Design>(
      [
        ['both', 'Reader and writer (2017)'],
        ['writer', 'Writer only (today)'],
      ],
      design,
      (v) => {
        design = v;
        row = v === 'both' ? 'reader' : 'writer';
        draw();
      },
      { label: 'Design' },
    );
    UI.add(f.body, [h('div.stack', seg, rows)]);
    f.side.appendChild(dots);
    draw();
  },

  params: (host) => {
    const f = UI.fig(host, {
      do: 'Where our 3,643 numbers live. Tap a part',
      tag: 'real',
    });
    const parts: Part[] = [
      {
        name: 'Token table',
        count: 688,
        color: 'var(--x)',
        text: '43 rows of 16 numbers: the meanings from Vectors.',
      },
      {
        name: 'Position stamps',
        count: 128,
        color: 'var(--pos)',
        text: '8 places, 16 numbers each.',
      },
      {
        name: 'Attention',
        count: 1024,
        color: 'var(--q)',
        text: 'Four 16 × 16 tables: one makes questions, one labels, one the lists to hand over, and one writes the blend back.',
      },
      {
        name: 'Thinking layer',
        count: 1072,
        color: 'var(--z)',
        text: '16 numbers fan out to 32 switches and back to 16, with a small offset for each.',
      },
      {
        name: 'Final scoring',
        count: 731,
        color: 'var(--ink)',
        text: 'A row of 16 numbers for each of the 43 words, plus one offset per word.',
      },
    ];
    let k = 2;
    const bar = h('div.split');
    const out = h('div.pad');

    const draw = (): void => {
      set(
        bar,
        parts.map((p, i) =>
          h('button' + (i === k ? '.on' : ''), {
            type: 'button',
            style: {
              flex: p.count + ' 1 0',
              '--c': p.color,
            },
            'aria-label': p.name,
            onclick: () => {
              k = i;
              draw();
            },
          }),
        ),
      );
      const part = parts[k];
      set(out, h('div.pad-h', h('span', part.name), h('b', UI.num(part.count) + ' numbers')), h('p', part.text));
      f.say(
        '688 + 128 + 1,024 + 1,072 + 731 = <b>3,643</b>. These numbers are the whole model. Everything it ' + q('knows') + ' is in them.',
      );
    };

    f.body.appendChild(bar);
    f.side.appendChild(out);
    draw();
  },

  'softmax-shift': (host) => {
    const f = UI.fig(host, { do: 'Pick a word and turn its score up or down', tag: 'real' });
    const fw = model().forward(LM.context('the cat sat on the'));
    const z = fw.logits[fw.T - 1];
    // the six likeliest words at the start; the bars keep this order
    const rows = LM.top(fw.probs[fw.T - 1], 6);
    let word = 'mat';
    const bars = UI.bars(f.side, { lw: '4.2em' });

    const draw = (): void => {
      const add = sl.value;
      const c = LM.id[word];
      const before = MX.shift(z, c, 0);
      const after = MX.shift(z, c, add);
      bars.set(rows.map((r) => ({ t: r.w, p: after[r.i], cls: r.i === c ? 'hot' : '' })));
      const p0 = before[c],
        p = after[c];
      const k = (p / (1 - p) / (p0 / (1 - p0))).toFixed(2);
      const rest =
        ' multiplies its odds by <b>' +
        k +
        '</b>. Its chance goes from ' +
        pct(p0) +
        ' to <b>' +
        pct(p) +
        '</b>. The other words keep their proportions.';
      const by = '<b>' + Math.abs(add).toFixed(1) + '</b>';
      f.say(
        add === 0
          ? 'Nothing added yet. <b>' +
              word +
              '</b> has a score of <b>' +
              z[c].toFixed(2).replace('-', '−') +
              '</b> and a chance of <b>' +
              pct(p0) +
              '</b>. Slide, and watch every other word answer.'
          : add > 0
            ? 'Adding ' + by + ' to ' + word + '’s score' + rest
            : 'Taking ' + by + ' from ' + word + '’s score' + rest,
      );
    };

    const sl = UI.slider({
      label: 'Add to its score',
      min: -3,
      max: 3,
      step: 0.1,
      value: 0,
      fmt: (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1),
      on: draw,
    });
    const chips = UI.chips<string>(
      ['mat', 'sofa', 'chair', 'box'],
      word,
      (v) => {
        word = v;
        sl.set(0);
        draw();
      },
      { label: 'Word' },
    );
    f.body.appendChild(h('div.stack', chips, sl.el));
    draw();
  },
});
