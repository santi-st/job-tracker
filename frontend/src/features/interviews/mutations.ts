import "server-only";

import { authedApi, sendWrite } from "@/features/auth/authed-api";
import { GENERIC_ERROR, UNREACHABLE_ERROR } from "@/lib/api/messages";
import { displayTimeZone } from "@/lib/dates";
import { failure } from "@/lib/form-state";
import { toInstant } from "@/lib/local-time";

import type { InterviewIds, InterviewSaveFailure, InterviewValues } from "./form-state";
import { CLOSED_MESSAGE } from "./rules";

type Answer = { data?: unknown; error?: unknown; response: Response };

const INVALID_DATE = "enter a date that exists.";

// What each of the API's error codes means to the User. All of them happen when something
// changed after the form was opened, so the pages are outdated too.
const OUTDATED: Record<string, string> = {
  application_closed: CLOSED_MESSAGE,
  interview_not_scheduled: "Only a scheduled interview can be rescheduled.",
  interview_not_found: "This interview doesn't exist anymore.",
  job_application_not_found: "This Job Application doesn't exist anymore.",
};

function toFailure({ error, response }: Answer): InterviewSaveFailure {
  if (response.status === 422) {
    // The date is all we send, so it's what the API didn't take.
    return { error: null, fieldErrors: { date: INVALID_DATE } };
  }
  const message = OUTDATED[(error as { code?: string } | undefined)?.code ?? ""];
  return message ? { ...failure(message), outdated: true } : failure(GENERIC_ERROR);
}

/** Why the fields don't make a date and time. Which dates are allowed is the API's rule. */
function unreadable({ date, time }: InterviewValues): InterviewSaveFailure {
  const fieldErrors: InterviewSaveFailure["fieldErrors"] = {};
  if (!date) {
    fieldErrors.date = "enter the date.";
  }
  if (!time) {
    fieldErrors.time = "enter the time.";
  }
  return { error: null, fieldErrors: date && time ? { date: INVALID_DATE } : fieldErrors };
}

/** Sends the form's date and time as an exact instant. Null once it's saved. */
async function save(
  values: InterviewValues,
  request: (body: { scheduled_at: string }) => Promise<Answer>,
): Promise<InterviewSaveFailure | null> {
  const scheduledAt = toInstant(values.date, values.time, displayTimeZone());
  if (!scheduledAt) {
    return unreadable(values);
  }
  const answer = await sendWrite(() => request({ scheduled_at: scheduledAt }));
  if (!answer) {
    return failure(UNREACHABLE_ERROR);
  }
  return answer.response.ok ? null : toFailure(answer);
}

export async function scheduleInterview(
  applicationId: number,
  values: InterviewValues,
): Promise<InterviewSaveFailure | null> {
  const api = await authedApi();
  return save(values, (body) =>
    api.POST("/applications/{application_id}/interviews", {
      params: { path: { application_id: applicationId } },
      body,
    }),
  );
}

export async function rescheduleInterview(
  { applicationId, interviewId }: InterviewIds,
  values: InterviewValues,
): Promise<InterviewSaveFailure | null> {
  const api = await authedApi();
  return save(values, (body) =>
    api.PATCH("/applications/{application_id}/interviews/{interview_id}", {
      params: { path: { application_id: applicationId, interview_id: interviewId } },
      body,
    }),
  );
}
