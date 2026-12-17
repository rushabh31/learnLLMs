/** Worked examples shared by the page renderer and the lazy example dialog. */
type Working = [plain: string, arithmetic: string, substitution: string];

/** A temporary quantity has its own scale and must never become a topic's final result. */
export type Calculation =
  [...Working, value: number] | [...Working, value: null, intermediate: { label: string; value: number; unit: string }];

export interface Topic {
  title: string;
  ask: string;
  key: string;
  rule: string;
  unit: string;
  /** Exact opening words of a related text block when the topic has no formula block. */
  anchor?: string;
  /** Opening words of other text blocks that link to this walkthrough. */
  related?: string[];
  cases: [{ label: string; steps: Calculation[] }, { label: string; steps: Calculation[] }];
}

export const mathsNumber = new Intl.NumberFormat('en', { maximumSignificantDigits: 6 });

/** Find the latest step where both cases have comparable numeric results. */
export function endpoints(topic: Topic): [Calculation, Calculation] | undefined {
  const [a, b] = topic.cases.map((c) => c.steps);
  for (let i = Math.min(a.length, b.length) - 1; i >= 0; i--) {
    if (a[i][3] !== null && b[i][3] !== null) return [a[i], b[i]];
  }
  return undefined;
}

export function countable(unit: string, max: number, values: number[]): boolean {
  return (
    /^(?:tokens|words|cards|patches|pairs|matches|entries|looks per head)$/.test(unit) &&
    max <= 12 &&
    values.every((v) => v >= 0 && Number.isInteger(v))
  );
}
