import { expect, it } from 'vitest';
import { loadCourse } from '../../src/content/load';
import { id } from '../../src/model/engine';

it('loads one complete before, working and after illustration for every lesson', () => {
  const { course, issues } = loadCourse(process.cwd());
  expect(issues.filter(({ level }) => level === 'error')).toEqual([]);
  const lessons = course!.lessons;
  expect(lessons.every((lesson) => lesson.concept?.frames.length === 3)).toBe(true);
  expect(new Set(lessons.map((lesson) => lesson.concept?.kind))).toEqual(
    new Set(['rank', 'lookup', 'pipeline', 'plot', 'branch', 'patch']),
  );
  const tokens = lessons.find((lesson) => lesson.id === 'tokens')!.concept!;
  expect(tokens.frames[2].tiles).toEqual([String(id.the), String(id.cat), String(id.cat)]);
});

it('agrees with the worked chance, update, loss and gradient examples', () => {
  const lessons = loadCourse(process.cwd()).course!.lessons;
  const concept = (id: string) => lessons.find((lesson) => lesson.id === id)!.concept!;

  const ranks = concept('guess').frames[1].values!;
  const matChance = ranks[0] / ranks.reduce((sum, value) => sum + value, 0);
  expect(concept('guess').trace.result).toContain(matChance.toFixed(2));

  const odds = concept('choose').frames[0].values!;
  const sharpened = odds.map((chance) => (chance / odds[1]) ** 2);
  expect(concept('choose').frames[1].values).toEqual(sharpened);
  const leader = Math.round((100 * sharpened[0]) / (sharpened[0] + sharpened[1]));
  expect(concept('choose').frames[2].values).toEqual([leader, 100 - leader]);

  const observedLoss = concept('learn').frames.map((frame) => frame.values![0]);
  expect(observedLoss).toEqual([0, 1, 2].map((weight) => (3 - weight) ** 2));

  const averageSlope = (2 + Number(concept('parallel').trace.changed)) / 2;
  expect(concept('parallel').trace.result).toContain(`= ${averageSlope}`);
});
