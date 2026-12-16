/** The contract between a lesson's `visuals.ts` and the app that mounts it. */

export interface VisualContext {
  /** the `props:` given to this visual in lesson.yaml (empty object when none) */
  props: Readonly<Record<string, unknown>>;
  /** id of the lesson the visual sits in ('home' on the start page) */
  lesson: string;
  /** mark a lesson as done (used by the final quiz) */
  done(lessonId: string): void;
}

/** Builds one visual inside `host`. The app awaits an async visual before marking its step ready. */
export type Visual = (host: HTMLElement, ctx: VisualContext) => void | Promise<void>;

export type VisualSet = Readonly<Record<string, Visual>>;

/** Declare the visuals of a lesson. The keys are the names used by `- visual: name` in lesson.yaml. */
export function defineVisuals<const S extends VisualSet>(set: S): S {
  return set;
}
