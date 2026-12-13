/** The form's fields as text, exactly as typed. The API is what validates them. */
export type ApplicationValues = {
  company: string;
  position: string;
  jobUrl: string;
  status: string;
};

/** The fields that can show an error of their own. */
export type FieldErrors = Partial<Record<"company" | "position" | "jobUrl", string>>;

/** Why it wasn't saved: a message about the whole form, about some fields, or both. */
export type SaveFailure = {
  error: string | null;
  fieldErrors: FieldErrors;
  /** The page shows something that changed since: it has to be loaded again. */
  outdated?: boolean;
};

/** What an action returns to the form when it doesn't redirect. */
export type ApplicationFormState = SaveFailure & {
  values: ApplicationValues;
  /** How many times it failed: a new number makes the form build its fields again. */
  attempt: number;
};

export function initialFormState(values: ApplicationValues): ApplicationFormState {
  return { error: null, fieldErrors: {}, values, attempt: 0 };
}
