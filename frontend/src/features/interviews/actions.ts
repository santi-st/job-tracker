"use server";

import { redirect } from "next/navigation";

import { refreshApplications } from "@/features/applications/refresh";

import type {
  InterviewFormState,
  InterviewIds,
  InterviewSaveFailure,
  InterviewValues,
} from "./form-state";
import { changeInterviewStatus, rescheduleInterview, scheduleInterview } from "./mutations";

function readValues(form: FormData): InterviewValues {
  return { date: String(form.get("date") ?? ""), time: String(form.get("time") ?? "") };
}

/** Back to the form with the errors, or on to the Job Application, where it's listed. */
function finish(
  applicationId: number,
  failure: InterviewSaveFailure | null,
  values: InterviewValues,
  previous: InterviewFormState,
): InterviewFormState {
  if (!failure || failure.outdated) {
    refreshApplications();
  }
  if (failure) {
    return { ...failure, values, attempt: previous.attempt + 1 };
  }
  redirect(`/applications/${applicationId}`);
}

// The ids are bound by the page and travel through the browser, so they can be tampered
// with. That's fine: the API checks on every request that the User owns them.

export async function submitSchedule(
  applicationId: number,
  previous: InterviewFormState,
  form: FormData,
): Promise<InterviewFormState> {
  const values = readValues(form);
  return finish(applicationId, await scheduleInterview(applicationId, values), values, previous);
}

export async function submitReschedule(
  ids: InterviewIds,
  previous: InterviewFormState,
  form: FormData,
): Promise<InterviewFormState> {
  const values = readValues(form);
  return finish(ids.applicationId, await rescheduleInterview(ids, values), values, previous);
}

/** Returns why it failed, or null. No redirect: the buttons are on the detail. */
export async function submitInterviewStatus(
  ids: InterviewIds,
  _: string | null,
  form: FormData,
): Promise<string | null> {
  const failure = await changeInterviewStatus(ids, String(form.get("status") ?? ""));
  if (!failure || failure.outdated) {
    refreshApplications();
  }
  return failure?.error ?? null;
}
