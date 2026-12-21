import "server-only";

import { authedApi, failedResponse, meansNotFound } from "@/features/auth/authed-api";
import type { components } from "@/lib/api/schema";
import type { InterviewStatus } from "@/lib/interview-status";

import type { InterviewIds } from "./form-state";

/** What the detail shows of an Interview. */
export type InterviewItem = {
  id: number;
  /** ISO date-time. */
  scheduledAt: string;
  status: InterviewStatus;
  /** The statuses it can change to now, as the API says. */
  statusOptions: InterviewStatus[];
  canReschedule: boolean;
};

type InterviewRead = components["schemas"]["InterviewDetailsRead"];

function toItem(interview: InterviewRead): InterviewItem {
  const { id, scheduled_at, status, allowed_statuses, can_reschedule } = interview;
  return {
    id,
    scheduledAt: scheduled_at,
    status,
    statusOptions: allowed_statuses,
    canReschedule: can_reschedule,
  };
}

/**
 * A Job Application's Interviews, newest first (the API sends them oldest first; the
 * wireframe puts the upcoming one on top). Null when the Job Application doesn't exist
 * for this User.
 */
export async function listInterviews(applicationId: number): Promise<InterviewItem[] | null> {
  const api = await authedApi();
  const { data, response } = await api.GET("/applications/{application_id}/interviews", {
    params: { path: { application_id: applicationId } },
  });
  if (meansNotFound(response)) {
    return null;
  }
  if (!data) {
    failedResponse(response, `/applications/${applicationId}/interviews`);
  }
  return data.map(toItem).reverse();
}

/** One Interview, or null when it doesn't exist for this User in that Job Application. */
export async function getInterview({
  applicationId,
  interviewId,
}: InterviewIds): Promise<InterviewItem | null> {
  const api = await authedApi();
  const { data, response } = await api.GET(
    "/applications/{application_id}/interviews/{interview_id}",
    { params: { path: { application_id: applicationId, interview_id: interviewId } } },
  );
  if (meansNotFound(response)) {
    return null;
  }
  if (!data) {
    failedResponse(response, `/applications/${applicationId}/interviews/${interviewId}`);
  }
  return toItem(data);
}
