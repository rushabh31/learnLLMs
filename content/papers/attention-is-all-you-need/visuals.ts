/*
 * Figures for the paper "Attention Is All You Need".
 * The names here are used by "- visual: name" in paper.yaml. The figures themselves are in two files:
 * real.ts reads our own small model, published.ts draws the paper's printed numbers and the illustrations.
 */
import { defineVisuals } from '@/visuals/define';
import { abstract, headcount, relay, results, stack, waves } from './published';
import { direct, order } from './real';

export default defineVisuals({
  'aiayn-architecture': async (host, ctx) => {
    const { architecture } = await import('./architecture');
    architecture(host, ctx);
  },
  'aiayn-relay': relay,
  'aiayn-direct': direct,
  'aiayn-order': order,
  'aiayn-stack': stack,
  'aiayn-results': results,
  'aiayn-headcount': headcount,
  'aiayn-eq1': async (host, ctx) => {
    const { eq1 } = await import('./equation');
    eq1(host, ctx);
  },
  'aiayn-waves': waves,
  'aiayn-abstract': abstract,
  'aiayn-pairs': async (host, ctx) => {
    const { pairs } = await import('./pairs');
    pairs(host, ctx);
  },
});
