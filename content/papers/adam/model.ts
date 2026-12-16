/** Run Algorithm 1 on a single parameter, with hand-picked teaching settings. */
export const start = 5;
export const rate = 0.1;
export const guard = 0.00000001;
export const retention = 0.5;
export const histories = { Steady: [2, 2, 2], Reversing: [2, -2, 2] } as const;

export function trace(slopes: readonly number[], keep = retention) {
  let position = start;
  let signed = 0;
  let squares = 0;
  let empty = 1;
  return slopes.map((slope) => {
    const before = position;
    const oldSigned = signed * keep;
    const oldSquares = squares * keep;
    const fresh = 1 - keep;
    const squared = slope ** 2;
    signed = oldSigned + fresh * slope;
    squares = oldSquares + fresh * squared;
    empty *= keep;
    const filled = 1 - empty;
    const direction = signed / filled;
    const sizeSquared = squares / filled;
    const side = Math.sqrt(sizeSquared);
    const denominator = side + guard;
    const ratio = direction / denominator;
    const amount = rate * ratio;
    position -= amount;
    return {
      before,
      oldSigned,
      oldSquares,
      signed,
      squares,
      empty,
      filled,
      squared,
      direction,
      sizeSquared,
      side,
      denominator,
      ratio,
      amount,
      position,
    };
  });
}

/** Relative timing from Section 6.2, measured in units of one Adam iteration. */
export const relativeTime = (iterations: number) => ({
  adam: iterations,
  low: iterations * 5,
  high: iterations * 10,
});
