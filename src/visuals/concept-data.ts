/** Schema shared by the lesson illustration renderer and its content checks. */
import { z } from 'zod';

const frame = z.object({
  label: z.string().min(1),
  tiles: z.array(z.string()).min(1).max(4),
  unit: z.enum(['percent', 'odds', 'votes']).optional(),
  values: z.array(z.number().finite()).max(9).optional(),
  caption: z.string().min(1),
});
const trace = z.object({
  words: z.string().min(1),
  substitution: z.string(),
  changed: z.string().min(1),
  result: z.string().min(1),
});
export const conceptSchema = z
  .object({
    kind: z.enum(['rank', 'lookup', 'pipeline', 'plot', 'branch', 'patch']),
    prediction: z.string().min(1),
    frames: z.tuple([frame, frame, frame]),
    trace,
  })
  .superRefine(({ kind, frames }, context) => {
    frames.forEach(({ tiles, values, unit }, index) => {
      const valid =
        kind === 'patch'
          ? values?.length === 9 && values.every((value) => value >= 0 && value <= 100)
          : kind === 'plot'
            ? values?.length === 1
            : kind === 'rank'
              ? values?.length === tiles.length &&
                values.every((value) => value >= 0) &&
                (values.every((value) => value === 0)
                  ? !unit
                  : unit && (unit !== 'percent' || values.reduce((sum, value) => sum + value, 0) === 100))
              : true;
      if (!valid) context.addIssue({ code: 'custom', path: ['frames', index, 'values'], message: 'Values must match the diagram.' });
    });
  });

export type Concept = z.infer<typeof conceptSchema>;
