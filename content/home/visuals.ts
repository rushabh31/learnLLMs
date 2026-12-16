/* Start page: draw the same model run at each reading depth. */
import * as LM from '@/model/engine';
import { bars, h, pct, s, set, toks } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { model, SUBJ, VERB, words } from '@/visuals/shared';

export default defineVisuals({
  'home-demo': (host) => {
    const sentence = h('div.demo-sentence');
    const relay = h('div.demo-relay', { 'aria-hidden': 'true' });
    const line = (d: string): SVGPathElement => s('path', { d, pathLength: 1 });
    const paths = (): SVGSVGElement =>
      s(
        'svg',
        { viewBox: '0 0 360 32', preserveAspectRatio: 'none' },
        line('M28 0 C28 22 180 5 180 32'),
        line('M104 0 C104 21 180 7 180 32'),
        line('M180 0 V32'),
        line('M256 0 C256 21 180 7 180 32'),
        line('M332 0 C332 22 180 5 180 32'),
      );
    set(relay, paths());
    const result = h('div.demo-result');
    const summary = h('div.demo-summary', { 'aria-live': 'polite' });
    const chance = bars(result, { lw: '4.5em' });
    const calculation = h('div.demo-calc');
    result.prepend(summary);
    result.append(calculation);
    set(host, sentence, relay, result);

    let subject = 0;
    let verb = 0;
    let run = model().forward(LM.context(words(SUBJ[subject], VERB[verb])));

    const showResult = (): void => {
      const probabilities = run.probs[run.T - 1];
      const [winner, runnerUp] = LM.top(probabilities, 2);
      set(summary, h('span', 'Top guess'), h('strong', winner.w), h('span.demo-percent', pct(winner.p)));
      chance.set([winner, runnerUp].map(({ w, p }, k) => ({ t: w, p, cls: k === 0 ? 'hot' : '' })));
      const scores = run.logits[run.T - 1];
      const divisor = scores.reduce((sum, score) => sum + Math.exp(score - scores[winner.i]), 0);
      set(
        calculation,
        h('span', 'Weight = e^(score − top score)'),
        h('span', `Chance ≈ top weight ÷ total = 1 ÷ ${divisor.toFixed(2)} = ${pct(winner.p)}`),
      );
    };

    const showSentence = (changed?: number): void => {
      const restore = changed != null && sentence.contains(document.activeElement);
      set(
        sentence,
        toks(words(SUBJ[subject], VERB[verb]), {
          blank: '?',
          swap: [1, 2],
          can: (i) => i === 1 || i === 2,
          on: (i) => {
            if (i === 1) subject = (subject + 1) % SUBJ.length;
            else verb = (verb + 1) % VERB.length;
            run = model().forward(LM.context(words(SUBJ[subject], VERB[verb])));
            showSentence(i);
            const trace = paths();
            trace.classList.add('tracing');
            set(relay, trace);
            showResult();
          },
        }),
      );
      if (restore) sentence.querySelectorAll('button')[changed - 1]?.focus({ preventScroll: true });
    };

    showSentence();
    showResult();
  },
});
