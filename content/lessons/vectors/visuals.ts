import { labelDepth, measureDepth } from '../figure-label';
import './figures.css';
/* Lesson 3, "vectors": every token becomes a list of numbers, and likeness of lists is likeness of meaning.
   Everything marked "Real model" is read from the tiny transformer in the engine. */
import * as LM from '@/model/engine';
import { UI, h, s, setFigure as set, type Loop } from '@/ui';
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
    const nums = h('div.nums.mt', { 'aria-label': 'Selected row values' });
    const key = h('div.lookup-key');
    /** `tapped`: the row just pulled, so its 16 numbers fill in left to right. */
    const draw = (tapped = false): void => {
      host.classList.toggle('filling', tapped && UI.motion());
      const w = sent[sel];
      set(
        key,
        h('strong', w + ' · row ' + LM.id[w]),
        labelDepth(h('span'), ['16 values ↓', 'Striped = negative', `Cell 1 ≈ ${M.emb(LM.id[w])[0].toFixed(3)}`]),
      );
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
        M.emb(LM.id[w]).map((v, i) => h('span', { style: { '--i': i } }, (Math.abs(v) < 0.05 ? 0 : v).toFixed(1))),
      );
      f.say({
        idea: `Token ${LM.id[w]} opens the matching row for ${q(w)}.`,
        closer: `${sent.filter((token) => token === w).length} matching tile(s) use these same ${LM.D} values. Stripes mean negative.`,
        full: `Row ${LM.id[w]}, component 1 ≈ ${M.emb(LM.id[w])[0].toFixed(3)}. The table stores ${LM.V} × ${LM.D} = ${LM.V * LM.D} values.`,
      });
    };
    UI.add(f.body, [tk, key]);
    const views = UI.panels(
      [
        ['Table', table],
        ['Row values', nums],
      ],
      { label: 'Embedding lookup view' },
    );
    views.classList.add('compact-panels');
    f.side.appendChild(views);
    draw();
  },

  'vec-compare': (host) => {
    const f = UI.fig(host, { do: 'Pick two words. How alike are their lists?', tag: 'real', say: 'right' });
    const M = model();
    const max = embMax();
    let a = 'cat';
    let b = 'kitten';
    const out = h('div.pad');
    const meter = h(
      'div.mt.cos-meter',
      { role: 'img' },
      h('div.cos-track', h('i')),
      h('div.cos-labels', h('span', '−1'), h('span', '0'), h('span', '+1')),
    );
    const draw = (): void => {
      const va = M.emb(LM.id[a]);
      const vb = M.emb(LM.id[b]);
      const c = LM.cos(va, vb);
      // Choose the coordinate with the largest contribution in magnitude.
      const coordinate = va.reduce((best, x, i) => (Math.abs(x * vb[i]) > Math.abs(va[best] * vb[best]) ? i : best), 0);
      const stripA = UI.vec(va, 'x', { max });
      const stripB = UI.vec(vb, 'x', { max });
      for (const strip of [stripA, stripB]) strip.children[coordinate].classList.add('compare-coordinate');
      const direction = va[coordinate] * vb[coordinate] < 0 ? 'opposite signs' : 'same sign';
      set(
        out,
        UI.vrow(a, stripA),
        UI.vrow(b, stripB),
        labelDepth(h('p.note.vec-coordinate'), [
          'Compare the strips',
          `Component ${coordinate + 1} · ${direction}`,
          `${va[coordinate].toFixed(2)} × ${vb[coordinate].toFixed(2)} ≈ ${(va[coordinate] * vb[coordinate]).toFixed(3)}`,
        ]),
      );
      meter.style.setProperty('--cosine', `${50 * (c + 1)}%`);
      meter.setAttribute('aria-label', `Cosine ${c.toFixed(3)}`);
      f.say({
        idea:
          c > 0.45
            ? 'The two vectors lean the same way.'
            : c < -0.45
              ? 'The two vectors lean apart.'
              : 'The two vectors are closer to perpendicular.',
        closer: `${a} and ${b}: signed cosine ≈ ${c.toFixed(3)}.`,
        full: `Dot product ${LM.dot(va, vb).toFixed(3)} ÷ (${MX.len(va).toFixed(3)} × ${MX.len(vb).toFixed(3)}) ≈ ${c.toFixed(3)}.`,
      });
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
      role: 'group',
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
      const placed: [number, number, number, number][] = [];
      const labels = s('g', { 'aria-hidden': 'true' });
      svg.append(labels);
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
        const wordLabel = s('text', { class: 'svgt', x, 'text-anchor': 'middle', style: 'cursor:pointer' }, w);
        labels.append(wordLabel);
        const box = wordLabel.getBBox();
        const half = Math.max(box.width / 2, w.length * 3.7) + 4;
        const tall = Math.max(box.height, 14) + 3;
        let lx = x;
        let ly = y - 13;
        const fits = (cx: number, cy: number): boolean =>
          cx - half >= 4 &&
          cx + half <= W - 4 &&
          cy >= tall + 4 &&
          cy <= H - 8 &&
          placed.every(([px, py, ph, pt]) => Math.abs(cx - px) >= ph + half || Math.abs(cy - py) >= Math.max(tall, pt)) &&
          ws.every((_, j) => Math.abs(sx(xs[j]) - cx) >= half + 4 || py(j) > cy + 5 || py(j) < cy - tall);
        // Search neighbouring positions from near to far so labels can escape a dense cluster horizontally.
        const positions = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
          .flatMap((dx) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((dy) => [dx, dy] as const))
          .sort(([ax, ay], [bx, by]) => ax * ax + ay * ay - bx * bx - by * by);
        for (const [dx, dy] of positions) {
          const cx = x + dx * 16;
          const cy = y - 13 + dy * 11;
          if (!fits(cx, cy)) continue;
          lx = cx;
          ly = cy;
          break;
        }
        placed.push([lx, ly, half, tall]);
        const g = s('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': w });
        UI.add(g, [
          s('circle', { cx: x, cy: y, r: 16, fill: 'transparent' }),
          s('circle', { cx: x, cy: y, r: sel === i ? 8 : 6, fill: col[k], stroke: 'var(--ink)', 'stroke-width': sel === i ? 2.5 : 1 }),
          s('line', { x1: x, y1: y - 5, x2: lx, y2: ly + 3, stroke: 'var(--line2)', 'pointer-events': 'none' }),
        ]);
        const go = (): void => {
          anim?.stop();
          sel = i;
          const focused = document.activeElement === g;
          draw();
          if (focused) svg.querySelector<SVGElement>(`[aria-label="${w}"]`)?.focus({ preventScroll: true });
          const n = near(i);
          // thin lines grow from the word to its three nearest neighbours, under the dots
          const lines = n.map(() => s('line', { x1: x, y1: y, stroke: 'var(--ink2)', 'stroke-width': 1.2, 'pointer-events': 'none' }));
          lines.forEach((l) => svg.insertBefore(l, svg.children[1]));
          anim = UI.tween(host, 400, (k) =>
            lines.forEach((l, m) => {
              l.setAttribute('x2', String(x + (sx(xs[n[m].j]) - x) * k));
              l.setAttribute('y2', String(y + (sy(ys[n[m].j]) - y) * k));
            }),
          );
          measureDepth(f.body, [
            `Nearest: ${n[0].w}`,
            n.map((x, rank) => `${rank + 1}. ${x.w}`).join(' · '),
            n.map((x) => `${x.w} ${x.c.toFixed(2)}`).join(' · '),
          ]);
          f.say({
            idea: `${n[0].w} is closest to ${w}, comparing all 16 numbers.`,
            closer: n.map((x) => `${x.w} ≈ ${x.c.toFixed(3)}`).join(' · '),
            full: `For ${n[0].w}, dot product ${LM.dot(M.emb(LM.id[w]), M.emb(LM.id[n[0].w])).toFixed(3)} ÷ product of lengths ≈ ${n[0].c.toFixed(3)}. The 2D map is a projection.`,
          });
        };
        wordLabel.setAttribute('x', String(lx));
        wordLabel.setAttribute('y', String(ly));
        wordLabel.setAttribute('pointer-events', 'bounding-box');
        wordLabel.addEventListener('click', go);
        g.addEventListener('click', go);
        g.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            go();
          }
        });
        svg.insertBefore(g, labels);
      });
    };
    const explain = (): void => {
      measureDepth(f.body, [
        'Flat map of the words',
        `${ws.filter((w) => LM.kind(w) === kind).length} labelled words`,
        '2D projection of 16D rows',
      ]);
      f.say({
        idea: 'Pick a word to trace its closest neighbours.',
        closer: `${ws.filter((w) => LM.kind(w) === kind).length} words in this group. The background shows the rest of the map.`,
        full: 'The map projects 16 learned coordinates onto two axes. Neighbours are ranked using the original 16 coordinates.',
      });
    };
    const pickGroup = (v: Group): void => {
      anim?.stop();
      kind = v;
      sel = null;
      draw();
      explain();
    };
    f.body.appendChild(UI.chips<Group>(names, kind, pickGroup, { label: 'Word group' }));
    f.side.appendChild(h('div.sq', svg));
    draw();
    explain();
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
    const scale = Math.max(embMax(), ...sent.flatMap((_, i) => [...posv(i + 1), ...fw.x0[i + 1]].map(Math.abs)));
    const draw = (): void => {
      const w = sent[sel];
      const t = sel + 1;
      const e = M.emb(LM.id[w]);
      const p = posv(t);
      const x = Array.from(fw.x0[t]);
      const max = scale;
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
      [e[0], p[0], x[0]].forEach((n, i) => {
        const row = out.children.item(2 * i);
        const first = row?.querySelector('.vec > :first-child');
        first?.classList.add('compare-coordinate');
        const label = row?.querySelector('.vl small');
        if (label) labelDepth(label, [label.textContent ?? '', 'Cell 1', `Cell 1 ≈ ${n.toFixed(2)}`]);
      });
      f.say({
        idea: `The position stamp adds place ${t} to the meaning of ${q(w)}.`,
        closer: `Position ${t} changes the first component of ${w} from ${e[0].toFixed(2)} to ${x[0].toFixed(2)}.`,
        full: `Component 1: meaning ${e[0].toFixed(3)} + position ${p[0].toFixed(3)} ≈ input ${x[0].toFixed(3)}.`,
      });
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
    const arrow = (deg: number, r: number, second = false): SVGElement =>
      s('path', {
        d: `M ${ox} ${oy} h ${r} m -6 -4 l 6 4 l -6 4`,
        transform: `rotate(${-deg} ${ox} ${oy})`,
        fill: 'none',
        stroke: 'var(--x)',
        'stroke-width': second ? 2 : 4,
        'stroke-dasharray': second ? '5 3' : null,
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
        arrow(deg, rb, true),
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
      labelDepth(stat.children[2].firstElementChild!, [fix(c), `${angle.toFixed(1)}°`, fix(c)]);
      labelDepth(stat.children[2].lastElementChild!, ['cos θ', 'angle between', 'signed projection']);
      const two = `<b>${first}</b> and <b>${second}</b>`;
      f.say({
        idea: c > 0.45 ? `${two} lean the same way.` : c < -0.45 ? `${two} lean apart.` : `${two} are closer to perpendicular.`,
        closer: `Angle ≈ ${angle.toFixed(2)}°. Cosine ≈ ${c.toFixed(3)}.`,
        full: `Dot product ${LM.dot(a, b).toFixed(3)} ÷ (${la.toFixed(3)} × ${lb.toFixed(3)}) ≈ ${c.toFixed(3)}. Taking inverse cosine gives ≈ ${angle.toFixed(2)}°.`,
      });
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
