"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ApplicationFormState, ApplicationValues, SaveFailure } from "./form-state";
import { createApplication, updateApplication } from "./mutations";

function readValues(form: FormData): ApplicationValues {
  const text = (name: string) => String(form.get(name) ?? "");
  return {
    company: text("company"),
    position: text("position"),
    jobUrl: text("job_url"),
    status: text("status"),
  };
}

/** Back to the form with the errors, or on to the saved Job Application's detail. */
function finish(
  result: { id: number } | SaveFailure,
  values: ApplicationValues,
  previous: ApplicationFormState,
): ApplicationFormState {
  if (!("id" in result)) {
    return { ...result, values, attempt: previous.attempt + 1 };
  }
  // The browser keeps pages it already visited. "layout" covers everything under
  // /applications: the list and the detail would otherwise show the old data.
  revalidatePath("/applications", "layout");
  redirect(`/applications/${result.id}`);
}

export async function submitNew(
  previous: ApplicationFormState,
  form: FormData,
): Promise<ApplicationFormState> {
  const values = readValues(form);
  return finish(await createApplication(values), values, previous);
}

// `id` is bound by EditApplication and travels through the browser, so it can be tampered
// with. That's fine: the API checks on every request that the User owns it.
export async function submitEdit(
  id: number,
  previous: ApplicationFormState,
  form: FormData,
): Promise<ApplicationFormState> {
  const values = readValues(form);
  return finish(await updateApplication(id, values), values, previous);
}
