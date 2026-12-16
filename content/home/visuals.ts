/* Start page: the live demo under the headline. It reads the real, tiny transformer. */
import { h, pct } from '@/ui';
import { defineVisuals } from '@/visuals/define';
import { swapper } from '@/visuals/shared';

export default defineVisuals({
  'home-demo': (host) => {
    const hint = h('p.demo-hint');
    swapper(host, (w, top) => {
      hint.innerHTML =
        'Tap <b>' +
        w[1] +
        '</b> or <b>' +
        w[2] +
        '</b> to change the sentence. Top guess right now: <b>' +
        top.w +
        '</b>, ' +
        pct(top.p) +
        '.';
    });
    host.insertBefore(hint, host.children[1]);
  },
});
