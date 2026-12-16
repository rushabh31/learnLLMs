/**
 * npm run train [-- --seed 4 --steps 700 --write]
 *
 * Trains the tiny transformer from random numbers on the course library, in Node, the same way lesson 8 does in the browser.
 * Without --write it only reports the result. With --write it replaces src/model/weights.ts.
 *
 * Careful: the lessons quote numbers from the shipped model (for example "mat 49%"). After writing new weights,
 * run "npm test" and read the lessons again; any number that moved has to be changed in the text.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as LM from '../src/model/engine';
import { ROOT, args } from './lib';

const { opt } = args();
const seed = Number(opt.seed ?? 4);
const steps = Number(opt.steps ?? 700);

const lib = LM.library();
const m = new LM.Model(seed);
const tr = new LM.Trainer(m, lib, { batch: 24, lr: 0.02, wd: 0.1, seed });
console.log(`Training ${m.n.toLocaleString('en')} numbers on ${lib.length} sentences, ${steps} nudges, seed ${seed}.`);
console.log(`  start   loss ${m.loss(lib).toFixed(3)}`);
for (let i = 1; i <= steps; i++) {
  // the same schedule as lesson 8: big steps first, smaller ones to settle
  const at = (i - 1) / steps;
  if (tr.opt) tr.opt.lr = at < 0.36 ? 0.02 : at < 0.64 ? 0.008 : at < 0.86 ? 0.003 : 0.001;
  tr.step();
  if (i % 100 === 0 || i === steps) console.log(`  ${String(i).padStart(5)}   loss ${m.loss(lib).toFixed(3)}`);
}
const p = m.next(['the', 'cat', 'sat', 'on', 'the']);
console.log(
  'After "the cat sat on the":  ' +
    LM.top(p, 5)
      .map((t) => `${t.w} ${(t.p * 100).toFixed(0)}%`)
      .join(', '),
);

if (opt.write === 'true') {
  const nums = Array.from(m.w, (v) => Number(v.toFixed(4))).join(',');
  writeFileSync(
    join(ROOT, 'src/model/weights.ts'),
    `/** The pretrained numbers of the tiny model: ${m.n.toLocaleString('en')} values found by training on ${lib.length} sentences. Regenerate with \`npm run train\`. */\n// prettier-ignore\nexport const W: readonly number[] = [${nums}];\n`,
  );
  console.log('Wrote src/model/weights.ts. Now run "npm test" and re-read the numbers quoted in the lessons.');
} else {
  console.log('Nothing was written. Add "-- --write" to replace src/model/weights.ts.');
}
