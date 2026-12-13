"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ApplicationFormState, ApplicationValues, SaveFailure } from "./form-state";
import { changeStatus, createApplication, deleteApplication, updateApplication } from "./mutations";

function readValues(form: FormData): ApplicationValues {
  const text = (name: string) => String(form.get(name) ?? "");
  return {
    company: text("company"),
    position: text("position"),
    jobUrl: text("job_url"),
    status: text("status"),
  };
}

// The browser keeps pages it already visited. "layout" covers everything under
// /applications: the list and the detail would otherwise show the old data.
function refreshApplications(): void {
  revalidatePath("/applications", "layout");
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
  refreshApplications();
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

/**
 * Returns why it failed, or null. No redirect: the dialog is on the detail, which comes
 * back refreshed in the same answer.
 */
export async function submitStatus(
  id: number,
  _: string | null,
  form: FormData,
): Promise<string | null> {
  const result = await changeStatus(id, String(form.get("status") ?? ""));
  if ("id" in result) {
    refreshApplications();
    return null;
  }
  if (result.outdated) {
    refreshApplications();
  }
  return result.error;
}

/** Returns why it failed, or goes to the list. */
export async function submitDelete(id: number): Promise<string | null> {
  const failure = await deleteApplication(id);
  if (failure) {
    return failure.error;
  }
  refreshApplications();
  // "replace" takes this page out of the browser's history: Back would find nothing there.
  redirect("/applications", "replace");
}
