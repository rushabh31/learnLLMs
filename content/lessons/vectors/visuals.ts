/* Lesson 3, "vectors": every token becomes a list of numbers, and likeness of lists is likeness of meaning.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, s, set, type Loop } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import * as MX from '@/visuals/maths';
import { embMax, model, q } from '@/visuals/shared';

/** The word groups that can be picked on the map of meaning. */
type Group = Exclude<LM.Kind, 'glue'>;

export default defineVisuals({
  'vec-lookup': (host) => {
    const f = UI.fig(host, { do: 'Tap a token to pull its row from the table', tag: 'real' });
    const M = model();
    const sent = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
    const list = Array.from(new Set(sent));
    const max = embMax();
    let sel = 1;
    const tk = h('div');
    const table = h('div.pad');
    const nums = h('div.nums.mt');
    /** `tapped`: the row just pulled, so its 16 numbers fill in left to right. */
    const draw = (tapped = false): void => {
      host.classList.toggle('filling', tapped && UI.motion());
      const w = sent[sel];
      set(
        tk,
        UI.toks(sent, {
          sub: sent.map((x) => LM.id[x]),
          sel,
          on: (i) => {
            sel = i;
            draw(true);
          },
        }),
      );
      const strip = (x: string): HTMLSpanElement => {
        const e = UI.vec(M.emb(LM.id[x]), 'x', { max });
        Array.from(e.children as HTMLCollectionOf<HTMLElement>).forEach((c, i) => c.style.setProperty('--i', String(i)));
        return e;
      };
      set(
        table,
        h('div.pad-h', h('span', 'The embedding table'), h('b', LM.V + ' rows × ' + LM.D + ' numbers')),
        list.map((x) => UI.vrow(x, strip(x), { small: 'row ' + LM.id[x], sel: x === w })),
        h('p.note.mt', '…and ' + (LM.V - list.length) + ' more rows, one for every token.'),
      );
      set(
        nums,
        M.emb(LM.id[w]).map((v, i) => h('span', { style: { '--i': i } }, v.toFixed(1))),
      );
      f.say(
        '<b>' +
          w +
          '</b> is token ' +
          LM.id[w] +
          ', so the model reads row ' +
          LM.id[w] +
          ': these 16 numbers. ' +
          'Strong = big, striped = negative. Nobody typed them in. Training found them.',
      );
    };
    UI.add(f.body, [tk, nums]);
    f.side.appendChild(table);
    draw();
  },

  'vec-compare': (host) => {
    const f = UI.fig(host, { do: 'Pick two words. How alike are their lists?', tag: 'real', say: 'right' });
    const M = model();
    const max = embMax();
    let a = 'cat';
    let b = 'kitten';
    const out = h('div.pad');
    const meter = h('div.mt');
    const bars = UI.bars(meter, { lw: '6em' });
    const draw = (): void => {
      const va = M.emb(LM.id[a]);
      const vb = M.emb(LM.id[b]);
      const c = LM.cos(va, vb);
      set(out, UI.vrow(a, UI.vec(va, 'x', { max })), UI.vrow(b, UI.vec(vb, 'x', { max })));
      bars.set([
        {
          t: 'how alike',
          p: Math.max(0, c),
          v: c.toFixed(2),
          cls: c > 0.6 ? 'hot' : '',
        },
      ]);
      if (c > 0.9) {
        f.say(
          'Almost the same list. The model never saw the letters of these words. It only noticed that <b>' +
            a +
            '</b> and <b>' +
            b +
            '</b> turn up in the same kinds of places, so it gave them the same meaning.',
        );
      } else if (c > 0.45) {
        f.say('Related. <b>' + a + '</b> and <b>' + b + '</b> are used in similar ways, so their lists point in a similar direction.');
      } else if (c > -0.15) {
        f.say('Not alike. These two words do different jobs in the stories, and their lists show it.');
      } else {
        f.say('Pointing in opposite directions: these words are used in ways that rarely overlap.');
      }
    };
    const first = UI.chips<string>(
      ['cat', 'dog', 'sat', 'mat', 'fish', 'tired'],
      a,
      (v) => {
        a = v;
        draw();
      },
      { label: 'First word' },
    );
    const second = UI.chips<string>(
      ['kitten', 'puppy', 'slept', 'rug', 'bone', 'sleepy', 'the'],
      b,
      (v) => {
        b = v;
        draw();
      },
      { label: 'Second word' },
    );
    f.body.appendChild(h('div.stack', first, second));
    UI.add(f.side, [out, meter]);
    draw();
  },

  'vec-map': (host) => {
    const f = UI.fig(host, { do: 'The model’s map of meaning. Pick a group, then tap a word', tag: 'real' });
    const M = model();
    const ws = LM.vocab.slice(1, 35);
    const rows = ws.map((w) => M.emb(LM.id[w]));
    const pts = LM.pca2(rows);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const W = 340;
    const H = 300;
    const pad = 26;
    const sx = (x: number): number => pad + ((x - Math.min(...xs)) / (Math.max(...xs) - Math.min(...xs))) * (W - 2 * pad);
    const sy = (y: number): number => H - pad - ((y - Math.min(...ys)) / (Math.max(...ys) - Math.min(...ys))) * (H - 2 * pad);
    const col: Record<LM.Kind, string> = {
      who: 'var(--who)',
      where: 'var(--where)',
      does: 'var(--does)',
      food: 'var(--food)',
      how: 'var(--how)',
      glue: 'var(--glue)',
    };
    const names: readonly (readonly [Group, string])[] = [
      ['who', 'Animals and people'],
      ['where', 'Places'],
      ['does', 'Actions'],
      ['food', 'Food'],
      ['how', 'Describing words'],
    ];
    let kind: Group = 'who';
    let sel: number | null = null;
    /** the glide or the growing lines, whichever is running */
    let anim: Loop | null = null;
    const svg = s('svg', {
      viewBox: `0 0 ${W} ${H}`,
      width: '100%',
      role: 'img',
      'aria-label': 'Words placed on a flat map by meaning',
    });
    /** The three words whose lists are most like word i. */
    const near = (i: number): { w: string; c: number; j: number }[] =>
      ws
        .map((w, j) => ({ w, c: LM.cos(rows[i], rows[j]), j }))
        .filter((x) => x.j !== i)
        .sort((p, r) => r.c - p.c)
        .slice(0, 3);
    /** t < 1: on the way from one flat line (t = 0) to their places (t = 1) */
    const draw = (t = 1): void => {
      const py = (i: number): number => H / 2 + (sy(ys[i]) - H / 2) * t;
      set(svg, s('rect', { x: 1, y: 1, width: W - 2, height: H - 2, rx: 10, fill: 'var(--card)', stroke: 'var(--line)' }));
      const placed: [number, number, number][] = [];
      // words outside the chosen group: faint dots in the background
      ws.forEach((w, i) => {
        const k = LM.kind(w);
        if (k === kind) return;
        svg.appendChild(s('circle', { cx: sx(xs[i]), cy: py(i), r: 4, fill: col[k], opacity: 0.3 }));
      });
      // words of the chosen group: labelled, tappable dots
      ws.forEach((w, i) => {
        const k = LM.kind(w);
        if (k !== kind) return;
        const x = sx(xs[i]);
        const y = py(i);
        // move the label up until it sits on no other label and on no other dot
        const half = w.length * 3.7 + 2;
        const clash = (ly: number): boolean =>
          placed.some((p) => Math.abs(p[0] - x) < p[2] + half && Math.abs(p[1] - ly) < 13) ||
          ws.some((_, j) => j !== i && Math.abs(sx(xs[j]) - x) < half + 7 && py(j) > ly - 18 && py(j) < ly + 11);
        let ly = y - 12;
        for (let n = 0; n < 10 && clash(ly); n++) ly -= 6;
        placed.push([x, ly, half]);
        const g = s('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': w });
        UI.add(g, [
          s('circle', { cx: x, cy: y, r: 16, fill: 'transparent' }),
          s('circle', { cx: x, cy: y, r: sel === i ? 8 : 6, fill: col[k], stroke: 'var(--ink)', 'stroke-width': sel === i ? 2.5 : 1 }),
          s('text', { class: 'svgt', x, y: ly, 'text-anchor': 'middle' }, w),
        ]);
        const go = (): void => {
          anim?.stop();
          sel = i;
          draw();
          const n = near(i);
          // thin lines grow from the word to its three nearest neighbours, under the dots
          const lines = n.map(() => s('line', { x1: x, y1: y, stroke: 'var(--ink2)', 'stroke-width': 1.2 }));
          lines.forEach((l) => svg.insertBefore(l, svg.children[1]));
          anim = UI.tween(host, 400, (k) =>
            lines.forEach((l, m) => {
              l.setAttribute('x2', String(x + (sx(xs[n[m].j]) - x) * k));
              l.setAttribute('y2', String(y + (sy(ys[n[m].j]) - y) * k));
            }),
          );
          f.say(
            'Closest to <b>' +
              w +
              '</b>: ' +
              n.map((x) => x.w + ' (' + x.c.toFixed(2) + ')').join(', ') +
              '. Measured on all 16 numbers; the flat map is only a rough sketch.',
          );
        };
        g.addEventListener('click', go);
        g.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            go();
          }
        });
        svg.appendChild(g);
      });
    };
    const pickGroup = (v: Group): void => {
      anim?.stop();
      kind = v;
      sel = null;
      draw();
      f.say('Words of one kind gather together, because the model uses them in the same way. Tap one to see its closest neighbours.');
    };
    f.body.appendChild(UI.chips<Group>(names, kind, pickGroup, { label: 'Word group' }));
    f.side.appendChild(h('div.sq', svg));
    draw(0);
    anim = UI.tween(host, 600, draw);
    f.say(
      '16 numbers squashed down to 2 so we can draw them. Words of one kind gather together. Tap a word to see its closest neighbours.',
    );
  },

  'vec-pos': (host) => {
    const f = UI.fig(host, { do: 'Tap either “the”. Same word, different place', tag: 'real' });
    const M = model();
    const sent = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
    const fw = M.forward(LM.seq(sent.join(' ')));
    let sel = 4;
    const tk = h('div');
    const out = h('div.pad');
    /** The position stamp of place t, read straight from the model's numbers. */
    const posv = (t: number): number[] => Array.from(M.w.subarray(M.off.P + t * LM.D, M.off.P + (t + 1) * LM.D));
    const draw = (): void => {
      const w = sent[sel];
      const t = sel + 1;
      const e = M.emb(LM.id[w]);
      const p = posv(t);
      const x = Array.from(fw.x0[t]);
      const max = Math.max(...e.map(Math.abs), ...p.map(Math.abs), ...x.map(Math.abs));
      const row = UI.toks(sent, {
        sub: sent.map((_, i) => i + 1),
        sel,
        on: (i) => {
          sel = i;
          draw();
        },
      });
      row.prepend(h('span.tok.cap', h('span.w', '\u00a0'), h('span.s', 'place')));
      set(tk, row);
      set(
        out,
        UI.vrow('meaning', UI.vec(e, 'x', { max }), { small: 'row for ' + w }),
        h('div.op', '+'),
        UI.vrow('place ' + t, UI.vec(p, 'pos', { max }), { small: 'position stamp' }),
        h('div.op', '='),
        UI.vrow('input', UI.vec(x, 'ink', { max }), { small: 'what goes in' }),
      );
      f.say(
        w === 'the'
          ? 'Both ' +
              q('the') +
              ' tokens start from the same green list. The amber stamp for place ' +
              t +
              ' is different from the other one, so the sum is different. Now the model can tell them apart.'
          : 'The meaning of <b>' +
              w +
              '</b> plus the stamp for place ' +
              t +
              '. Without the stamp, ' +
              q('cat sat on mat') +
              ' and ' +
              q('mat sat on cat') +
              ' would look identical to the model.',
      );
    };
    f.body.appendChild(tk);
    f.side.appendChild(out);
    draw();
  },

  'vec-angle': (host) => {
    const f = UI.fig(host, { do: 'Pick two words and see the angle between their lists', tag: 'real' });
    const M = model();
    let first = 'cat';
    let second = 'kitten';
    const fix = (x: number): string => x.toFixed(3).replace('-', '−');
    const svg = s('svg', { viewBox: '0 0 240 90', width: '100%', role: 'img' });
    const stat = h('div.stat');
    /** what is drawn now: the angle in degrees and the two lengths */
    let cur: [number, number, number] = [0, 0, 0];
    let anim: Loop | null = null;
    const [ox, oy] = [120, 84];
    const at = (deg: number, r: number): [number, number] => [
      ox + r * Math.cos((deg * Math.PI) / 180),
      oy - r * Math.sin((deg * Math.PI) / 180),
    ];
    const arrow = (deg: number, r: number): SVGElement =>
      s('path', {
        d: `M ${ox} ${oy} h ${r} m -6 -4 l 6 4 l -6 4`,
        transform: `rotate(${-deg} ${ox} ${oy})`,
        fill: 'none',
        stroke: 'var(--x)',
        'stroke-width': 3,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
    const picture = (): void => {
      const [deg, ra, rb] = cur;
      const [tx, ty] = at(deg, rb);
      const [ex, ey] = at(deg, 18);
      // a narrow angle has no room between its arrows, so its number sits just outside them
      const [nx, ny] = at(deg < 50 ? deg + 22 : deg / 2, 32);
      const right = tx >= ox - 1;
      set(
        svg,
        arrow(0, ra),
        arrow(deg, rb),
        s('path', { d: `M ${ox + 18} ${oy} A 18 18 0 0 0 ${ex} ${ey}`, fill: 'none', stroke: 'var(--deep)', 'stroke-width': 1.5 }),
        s('text', { class: 'svgt', x: nx, y: ny + 4, 'text-anchor': 'middle' }, Math.round(deg) + '°'),
        s('text', { class: 'svgm', x: ox + ra + 5, y: oy + 3 }, first),
        s(
          'text',
          { class: 'svgm', x: tx + (right ? 5 : -5), y: Math.min(ty - 2, oy - 12), 'text-anchor': right ? 'start' : 'end' },
          second,
        ),
      );
    };
    const draw = (): void => {
      const a = M.emb(LM.id[first]);
      const b = M.emb(LM.id[second]);
      const [la, lb, c, angle] = [MX.len(a), MX.len(b), LM.cos(a, b), MX.angle(a, b)];
      const to: [number, number, number] = [angle, 45 * la, 45 * lb];
      const from = cur[1] ? cur : to;
      anim?.stop();
      anim = UI.tween(host, 400, (k) => {
        cur = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
        picture();
      });
      const deg = Math.round(angle);
      svg.setAttribute('aria-label', `${first} and ${second} as two arrows, ${deg}° apart`);
      const tile = (v: number, t: string): HTMLElement => h('div', h('b', fix(v)), h('span', t));
      set(stat, tile(LM.dot(a, b), 'a · b'), tile(la * lb, '|a| × |b|'), tile(c, 'cos θ'));
      const two = `<b>${first}</b> and <b>${second}</b>`;
      f.say(
        c > 0.9
          ? `${two} point almost the same way, <b>${deg}°</b> apart. The dot product nearly equals the two lengths multiplied, so the cosine is <b>${fix(c)}</b>.`
          : c > 0.2
            ? `${two} lean the same way, <b>${deg}°</b> apart. The dot product is ${Math.round(c * 100)}% of what two lists this long could reach.`
            : c >= -0.2
              ? `${two} are <b>${deg}°</b> apart, close to a right angle. Their products cancel out, so the cosine is <b>${fix(c)}</b>: unrelated.`
              : `${two} point apart, <b>${deg}°</b>. Where one list is positive the other is mostly negative, so the cosine is <b>${fix(c)}</b>.`,
      );
    };
    f.body.appendChild(
      h(
        'div.stack',
        UI.chips<string>(
          ['cat', 'mat', 'sat'],
          first,
          (v) => {
            first = v;
            draw();
          },
          { label: 'First word' },
        ),
        UI.chips<string>(
          ['kitten', 'dog', 'rug', 'slept'],
          second,
          (v) => {
            second = v;
            draw();
          },
          { label: 'Second word' },
        ),
      ),
    );
    f.side.appendChild(h('div.stack', h('div.pad', svg), stat));
    draw();
  },
});
