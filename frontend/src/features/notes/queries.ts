import "server-only";

import { authedApi, failedResponse, meansNotFound } from "@/features/auth/authed-api";

/** What the detail shows of a Note. */
export type NoteItem = {
  id: number;
  body: string;
  /** ISO date-time. */
  createdAt: string;
};

/**
 * A Job Application's Notes, newest first, as the API sends them. Null when the Job
 * Application doesn't exist for this User.
 */
export async function listNotes(applicationId: number): Promise<NoteItem[] | null> {
  const api = await authedApi();
  const { data, response } = await api.GET("/applications/{application_id}/notes", {
    params: { path: { application_id: applicationId } },
  });
  if (meansNotFound(response)) {
    return null;
  }
  if (!data) {
    failedResponse(response, `/applications/${applicationId}/notes`);
  }
  return data.map(({ id, body, created_at }) => ({ id, body, createdAt: created_at }));
}
