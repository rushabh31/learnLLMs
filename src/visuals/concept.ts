/** Lesson introductions use authored illustrations alongside their existing live figures. */
import type { Concept } from './concept-data';
import './concept.css';

const ns = 'http://www.w3.org/2000/svg';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function svgNode<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function plot(data: Concept, at: number): SVGSVGElement {
  const points = data.frames.map((frame) => frame.values?.[0] ?? 0);
  const low = Math.min(...points);
  const span = Math.max(...points) - low || 1;
  const x = (i: number): number => 18 + i * (76 / (points.length - 1));
  const y = (v: number): number => 40 - ((v - low) / span) * 23;
  const svg = svgNode('svg', { viewBox: '0 0 112 46', class: 'concept-plot', 'aria-hidden': 'true' });
  svg.append(svgNode('path', { d: 'M 9 10 V 42 H 106', class: 'concept-axis' }));
  svg.append(
    svgNode('polyline', {
      points: points
        .slice(0, at + 1)
        .map((v, i) => `${x(i)},${y(v)}`)
        .join(' '),
    }),
  );
  points.slice(0, at + 1).forEach((v, i) => {
    svg.append(svgNode('circle', { cx: x(i), cy: y(v), r: i === at ? 4 : 3, class: i === at ? 'concept-dot-now' : '' }));
  });
  return svg;
}

function art(data: Concept, index: number, detailed: boolean): HTMLElement {
  const frame = data.frames[index];
  const board = element('div', `concept-art concept-${data.kind}`);
  if (data.kind === 'plot') board.append(plot(data, index));
  if (data.kind === 'patch') {
    const patch = element('span', 'concept-pixels');
    for (const value of frame.values ?? []) {
      const pixel = element('i', '');
      pixel.style.setProperty('--pixel', `${value}%`);
      patch.append(pixel);
    }
    board.append(patch);
  }
  const tiles = element('span', 'concept-tiles');
  if (data.kind === 'rank' && !frame.values?.some(Boolean)) board.classList.add('concept-unranked');
  const total = frame.values?.reduce((sum, value) => sum + value, 0) || 1;
  frame.tiles.forEach((tile, i) => {
    const chip = element('span', 'concept-tile', tile);
    if (data.kind === 'rank') {
      const value = frame.values?.[i] ?? 0;
      if (!board.classList.contains('concept-unranked')) {
        if (detailed) {
          const unit =
            frame.unit === 'percent' ? '%' : frame.unit === 'votes' ? (value === 1 ? ' vote' : ' votes') : value === 1 ? ' part' : ' parts';
          chip.append(element('small', 'concept-value', `${value}${unit}`));
        }
        const meter = element('span', 'concept-meter');
        const fill = element('span', 'concept-fill');
        fill.style.inlineSize = `${(value / total) * 100}%`;
        meter.append(fill);
        chip.append(meter);
      }
    }
    tiles.append(chip);
  });
  if (data.kind === 'plot' && detailed) tiles.append(element('strong', 'concept-plot-value', String(frame.values?.[0])));
  board.append(tiles);
  return board;
}

function mount(host: HTMLElement, data: Concept): void {
  let current = 0;
  let order: readonly number[] = [];
  let revealed = 0;
  let animations: Animation[] = [];
  const figure = element('figure', 'concept-figure');
  const strip = element('div', 'concept-strip');
  const previous = element('button', 'concept-control concept-prev', 'Previous');
  const next = element('button', 'concept-control concept-next', 'Next');
  const replay = element('button', 'concept-control concept-replay', 'Replay');
  const counter = element('span', 'concept-count');
  const controls = element('div', 'concept-controls');
  const caption = element('figcaption', 'concept-caption');
  const sentence = element('span', 'concept-sentence');
  const equation = element('span', 'concept-equation');
  controls.append(previous, counter, next, replay);
  caption.setAttribute('aria-live', 'polite');
  caption.append(sentence, equation);
  const heading = element('div', 'concept-heading');
  heading.append(element('strong', '', 'How it works'), element('span', '', 'Illustration'));
  controls.setAttribute('aria-label', 'Illustration frames');
  previous.setAttribute('aria-label', 'Previous frame');
  next.setAttribute('aria-label', 'Next frame');
  replay.setAttribute('aria-label', 'Replay illustration');
  figure.append(heading, strip, caption, controls);
  host.append(figure);

  const paint = (): void => {
    const depth = Number(document.documentElement.dataset.depth) || 1;
    order = depth === 1 ? [0, 2] : [0, 1, 2];
    if (!order.includes(current)) current = 2;
    const position = order.indexOf(current);
    const frames = order.map((index) => {
      const frame = data.frames[index];
      const card = element('span', 'concept-frame');
      if (index === current) card.dataset.active = '';
      if (index > revealed && current !== index) card.dataset.pending = '';
      card.append(element('span', 'concept-label', frame.label), art(data, index, depth > 1));
      return card;
    });
    strip.replaceChildren(...frames);
    counter.textContent = `${position + 1} of ${order.length}`;
    sentence.textContent = depth === 1 && current === 0 ? data.prediction : data.frames[current].caption;
    equation.hidden = depth < 3;
    if (depth === 3) {
      const { words, substitution, changed, result } = data.trace;
      equation.replaceChildren(document.createTextNode(words));
      if (current === 2) {
        equation.append(
          document.createTextNode(` · ${substitution}`),
          element('mark', 'concept-changed', changed),
          document.createTextNode(result),
        );
      }
    }
    figure.setAttribute('aria-label', 'How it works · Illustration');
  };

  const show = (index: number): void => {
    current = order[index];
    revealed = Math.max(revealed, current);
    animations.forEach((animation) => animation.cancel());
    animations = [];
    paint();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = strip.querySelector<HTMLElement>('[data-active] .concept-art');
    if (!target) return;
    const timing = { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' };
    const stroke = target.querySelector('polyline');
    if (stroke && stroke.getTotalLength() > 0) {
      const length = stroke.getTotalLength();
      animations.push(
        stroke.animate(
          [
            { strokeDasharray: `${length}`, strokeDashoffset: length },
            { strokeDasharray: `${length}`, strokeDashoffset: 0 },
          ],
          timing,
        ),
      );
    } else if (target.querySelector('.concept-fill')) {
      for (const bar of target.querySelectorAll('.concept-fill')) {
        animations.push(bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], timing));
      }
    } else {
      for (const [i, tile] of Array.from(target.querySelectorAll('.concept-tile, .concept-pixels')).entries()) {
        animations.push(
          tile.animate([{ transform: 'scale(.88)' }, { transform: 'scale(1)' }], {
            ...timing,
            delay: i * 32,
            fill: 'backwards',
          }),
        );
      }
    }
  };
  const move = (direction: number): void => show((order.indexOf(current) + direction + order.length) % order.length);
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  replay.addEventListener('click', () => {
    revealed = 0;
    show(0);
  });
  figure.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  window.addEventListener('learn-depth', paint);
  paint();
}

for (const host of document.querySelectorAll<HTMLElement>('[data-concept-visual]')) {
  const raw = host.dataset.conceptVisual;
  if (raw) mount(host, JSON.parse(raw) as Concept);
}
