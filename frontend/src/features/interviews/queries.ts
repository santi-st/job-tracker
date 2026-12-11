import "server-only";

import { authedApi, failedResponse, meansNotFound } from "@/features/auth/authed-api";
import type { InterviewStatus } from "@/lib/interview-status";

/** What the detail shows of an Interview. */
export type InterviewItem = {
  id: number;
  /** ISO date-time. */
  scheduledAt: string;
  status: InterviewStatus;
};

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
  return data
    .map(({ id, scheduled_at, status }) => ({ id, scheduledAt: scheduled_at, status }))
    .reverse();
}
