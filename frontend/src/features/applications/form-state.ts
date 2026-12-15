import type { FormState, SaveFailure } from "@/lib/form-state";

/** The form's fields as text, exactly as typed. The API is what validates them. */
export type ApplicationValues = {
  company: string;
  position: string;
  jobUrl: string;
  status: string;
};

/** The fields that can show an error of their own. */
export type ApplicationField = "company" | "position" | "jobUrl";

export type ApplicationSaveFailure = SaveFailure<ApplicationField>;
export type ApplicationFormState = FormState<ApplicationValues, ApplicationField>;

export function initialFormState(values: ApplicationValues): ApplicationFormState {
  return { error: null, fieldErrors: {}, values, attempt: 0 };
}
