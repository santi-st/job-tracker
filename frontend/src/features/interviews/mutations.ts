import "server-only";

import { authedApi, sendWrite } from "@/features/auth/authed-api";
import { GENERIC_ERROR, UNREACHABLE_ERROR } from "@/lib/api/messages";
import { displayTimeZone } from "@/lib/dates";
import { failure } from "@/lib/form-state";
import type { InterviewStatus } from "@/lib/interview-status";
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
  invalid_status_transition: "The interview had already changed. This is how it is now.",
  interview_not_found: "This interview doesn't exist anymore.",
  job_application_not_found: "This Job Application doesn't exist anymore.",
};

function toFailure({ error }: Answer): InterviewSaveFailure {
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

/** Sends a write. Null once it's saved; `invalid` is what a 422 means for this write. */
async function send(
  request: () => Promise<Answer>,
  invalid: InterviewSaveFailure,
): Promise<InterviewSaveFailure | null> {
  const answer = await sendWrite(request);
  if (!answer) {
    return failure(UNREACHABLE_ERROR);
  }
  if (answer.response.ok) {
    return null;
  }
  return answer.response.status === 422 ? invalid : toFailure(answer);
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
  // The date is all it sends, so a 422 is about the date.
  return send(() => request({ scheduled_at: scheduledAt }), {
    error: null,
    fieldErrors: { date: INVALID_DATE },
  });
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

/** Null once it's saved. The status comes from a button: the API says which ones exist. */
export async function changeInterviewStatus(
  { applicationId, interviewId }: InterviewIds,
  status: string,
): Promise<InterviewSaveFailure | null> {
  const api = await authedApi();
  return send(
    () =>
      api.PATCH("/applications/{application_id}/interviews/{interview_id}", {
        params: { path: { application_id: applicationId, interview_id: interviewId } },
        body: { status: status as InterviewStatus },
      }),
    failure(GENERIC_ERROR),
  );
}
