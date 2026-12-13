import "server-only";

import { authedApi, redirectIfSignedOut } from "@/features/auth/authed-api";
import { GENERIC_ERROR, UNREACHABLE_ERROR } from "@/lib/api/messages";
import type { components } from "@/lib/api/schema";
import type { ApplicationStatus } from "@/lib/application-status";

import type { ApplicationValues, FieldErrors, SaveFailure } from "./form-state";

type Saved = { id: number };
type FieldError = components["schemas"]["FieldError"];
type Answer = { data?: Saved; error?: unknown; response: Response };

// The rules live in the API; this only words its answer. Keyed by the API's field name.
const FIELDS: Record<string, { name: keyof FieldErrors; invalid: string; tooLong: string }> = {
  company: {
    name: "company",
    invalid: "enter the company name.",
    tooLong: "this company name is too long.",
  },
  position: {
    name: "position",
    invalid: "enter the position.",
    tooLong: "this position is too long.",
  },
  job_url: {
    name: "jobUrl",
    invalid: "enter a full URL, starting with http:// or https://.",
    tooLong: "this URL is too long.",
  },
};

function toFieldErrors(errors: FieldError[]): FieldErrors {
  const fieldErrors: FieldErrors = {};
  for (const { loc, type } of errors) {
    // loc is the path to the value: ["body", "company"].
    const field = FIELDS[String(loc.at(-1))];
    if (field) {
      fieldErrors[field.name] = type === "string_too_long" ? field.tooLong : field.invalid;
    }
  }
  return fieldErrors;
}

function failure(error: string): SaveFailure {
  return { error, fieldErrors: {} };
}

function toFailure({ error, response }: Answer): SaveFailure {
  if (response.status === 404) {
    return failure("This Job Application doesn't exist anymore.");
  }
  if (response.status === 409) {
    // Another tab got there first, so this page offers options that no longer apply.
    return {
      ...failure("The status had already changed. This is the current one."),
      outdated: true,
    };
  }
  if (response.status !== 422) {
    return failure(GENERIC_ERROR);
  }
  const { errors } = error as components["schemas"]["ValidationErrorResponse"];
  const fieldErrors = toFieldErrors(errors);
  // An error on something the form can't point at must not fail in silence.
  return Object.keys(fieldErrors).length > 0
    ? { error: null, fieldErrors }
    : failure(GENERIC_ERROR);
}

/**
 * Sends a write and returns the API's answer, or null if it can't be reached. Unlike a
 * query, a failure doesn't throw: error.tsx would replace the form and lose what the User
 * typed.
 */
async function send(request: () => Promise<Answer>): Promise<Answer | null> {
  let answer: Answer;
  try {
    answer = await request();
  } catch {
    return null;
  }
  // Outside the try: redirect() works by throwing, and the catch would swallow it.
  redirectIfSignedOut(answer.response);
  return answer;
}

/** Sends a write and returns the saved id, or why it failed. */
async function save(request: () => Promise<Answer>): Promise<Saved | SaveFailure> {
  const answer = await send(request);
  if (!answer) {
    return failure(UNREACHABLE_ERROR);
  }
  return answer.data ? { id: answer.data.id } : toFailure(answer);
}

function toBody({ company, position, jobUrl }: ApplicationValues) {
  // A blank URL means "none": null clears a saved one, "" would be an invalid URL.
  return { company, position, job_url: jobUrl.trim() || null };
}

export async function createApplication(values: ApplicationValues): Promise<Saved | SaveFailure> {
  const api = await authedApi();
  // The status is whatever the form sent; the API rejects one that doesn't exist.
  const body = { ...toBody(values), status: values.status as ApplicationStatus };
  return save(() => api.POST("/applications", { body }));
}

/** Saves the form's fields. Not the status: it has its own rules and its own screen. */
export async function updateApplication(
  id: number,
  values: ApplicationValues,
): Promise<Saved | SaveFailure> {
  const api = await authedApi();
  return save(() =>
    api.PATCH("/applications/{application_id}", {
      params: { path: { application_id: id } },
      body: toBody(values),
    }),
  );
}

export async function changeStatus(id: number, status: string): Promise<Saved | SaveFailure> {
  const api = await authedApi();
  return save(() =>
    api.PATCH("/applications/{application_id}", {
      params: { path: { application_id: id } },
      body: { status: status as ApplicationStatus },
    }),
  );
}

/** Returns why it wasn't deleted, or null when it's gone. */
export async function deleteApplication(id: number): Promise<SaveFailure | null> {
  const api = await authedApi();
  const answer = await send(() =>
    api.DELETE("/applications/{application_id}", { params: { path: { application_id: id } } }),
  );
  if (!answer) {
    return failure(UNREACHABLE_ERROR);
  }
  // Already gone (another tab, a second click) is what the User wanted, not a failure.
  const gone = answer.response.ok || answer.response.status === 404;
  return gone ? null : toFailure(answer);
}
