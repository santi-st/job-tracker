/** Why a write wasn't saved: a message about the whole form, about some fields, or both. */
export type SaveFailure<Field extends string = never> = {
  error: string | null;
  fieldErrors: Partial<Record<Field, string>>;
  /** The page shows something that changed since: it has to be loaded again. */
  outdated?: boolean;
};

/** What a form's action returns when it doesn't redirect. */
export type FormState<Values, Field extends string> = SaveFailure<Field> & {
  values: Values;
  /** How many times it failed: a new number makes the form build its fields again. */
  attempt: number;
};

/** A failure about the whole form, not about one field. */
export function failure(error: string): { error: string; fieldErrors: Record<never, string> } {
  return { error, fieldErrors: {} };
}
