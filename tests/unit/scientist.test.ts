/**
 * The 32 topics of the Scientist path, and where each one is taught: one row per lesson a topic lands in, with a
 * figure of that lesson. A lesson that carries a topic has all three depths.
 * Rows that are not written yet are skipped through the two sets below; the review after Stage 1 empties both.
 */
import { describe, expect, it } from 'vitest';
import { blocksOf, loadCourse, visualsIn } from '../../src/content/load';

const TOPICS: readonly [topic: string, lesson: string, figure: string][] = [
  ['1.1 encoder-decoder to decoder-only', 'inside', 'halves'],
  ['1.2 tokenisation strategies', 'tokens', 'tok-ways'],
  ['1.3 attention and its variants', 'context', 'att-grid'],
  ['1.4 sampling and beam search', 'choose', 'beam'],
  ['2.1 data preparation', 'clean', 'clean-copies'],
  ['2.2 distributed training', 'parallel', 'par-data'],
  ['2.3 training optimisation', 'steady', 'steady-shape'],
  ['2.4 monitoring', 'monitor', 'mon-gap'],
  ['3.1 storage formats and chat templates', 'assistant', 'chat-format'],
  ['3.2 synthetic data generation', 'craft', 'craft-write'],
  ['3.3 data enhancement', 'craft', 'craft-keep'],
  ['3.4 quality filtering', 'clean', 'clean-near'],
  ['3.4 quality filtering', 'craft', 'craft-keep'],
  ['4.1 full fine-tuning, LoRA, QLoRA', 'finetune', 'lora'],
  ['4.1 full fine-tuning, LoRA, QLoRA', 'shrink', 'shrink-plug'],
  ['4.2 training parameters', 'steady', 'steady-batch'],
  ['4.2 training parameters', 'finetune', 'ft-dials'],
  ['4.3 distributed fine-tuning', 'parallel', 'par-memory'],
  ['4.4 monitoring fine-tuning', 'monitor', 'mon-read'],
  ['5.1 rejection sampling', 'pairs', 'pair-make'],
  ['5.2 direct preference optimisation', 'pairs', 'pair-dpo'],
  ['5.3 reward model', 'prefer', 'scorer'],
  ['5.4 reinforcement learning', 'reason', 'rl-group'],
  ['6.1 automated benchmarks', 'exam', 'exam-leak'],
  ['6.2 human evaluation', 'judges', 'judge-arena'],
  ['6.3 model-based evaluation', 'judges', 'judge-own'],
  ['6.4 error analysis', 'exam', 'exam-split'],
  ['7.1 precision levels', 'shrink', 'shrink-bits'],
  ['7.1 precision levels', 'shrink', 'shrink-ruler'],
  ['7.2 GGUF and llama.cpp', 'shrink', 'shrink-file'],
  ['7.3 GPTQ and AWQ', 'calibrate', 'cal-watch'],
  ['7.4 SmoothQuant and ZeroQuant', 'calibrate', 'cal-outlier'],
  ['8.1 merging', 'merge', 'merge-mix'],
  ['8.2 multimodal', 'see', 'clip'],
  ['8.2 multimodal', 'draw', 'draw-noise'],
  ['8.3 interpretability', 'inspect', 'ins-switch'],
  ['8.4 test-time compute', 'search', 'search-votes'],
];

/** New lessons that are still placeholders. */
const PENDING = new Set([
  'clean',
  'steady',
  'parallel',
  'monitor',
  'craft',
  'pairs',
  'exam',
  'judges',
  'shrink',
  'calibrate',
  'merge',
  'draw',
  'inspect',
  'search',
]);
/** Figures that Stage 1 adds to lessons which already exist. */
const PENDING_FIGURES = new Set(['halves', 'tok-ways', 'beam', 'chat-format', 'ft-dials', 'scorer', 'rl-group']);

const course = loadCourse(process.cwd()).course!;

describe('the Scientist path', () => {
  it('has 32 topics', () => {
    expect(new Set(TOPICS.map(([t]) => t)).size).toBe(32);
  });

  it('names only lessons of the course, pending or not', () => {
    const ids = course.lessons.map((l) => l.id);
    for (const id of [...TOPICS.map((t) => t[1]), ...PENDING]) expect(ids).toContain(id);
  });

  const written = TOPICS.filter(([, id, figure]) => !PENDING.has(id) && !PENDING_FIGURES.has(figure));
  it.each(written)('%s: taught in %s, with %s, at all three depths', (_topic, id, figure) => {
    const lesson = course.lessons.find((l) => l.id === id)!;
    expect(visualsIn(blocksOf(lesson)).map((v) => v.name)).toContain(figure);
    expect(
      lesson.more.some((m) => !m.advanced),
      'a section at depth 2',
    ).toBe(true);
    expect(
      lesson.more.filter((m) => m.advanced),
      'exactly one section at depth 3',
    ).toHaveLength(1);
    expect(
      lesson.more.map((m) => m.title),
      'facts about real models',
    ).toContain('In real LLMs');
  });
});
