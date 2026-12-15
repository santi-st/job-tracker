import "server-only";

import { authedApi, failedResponse, meansNotFound } from "@/features/auth/authed-api";
import type { components } from "@/lib/api/schema";
import type { ApplicationStatus } from "@/lib/application-status";

/** What a list card needs, and nothing else (no job URL, no timestamps). */
export type ApplicationSummary = {
  id: number;
  company: string;
  position: string;
  status: ApplicationStatus;
  /** ISO date-time, or null when no Interview is scheduled. */
  nextInterviewAt: string | null;
};

type ApplicationRead = components["schemas"]["JobApplicationRead"];

function toSummary(application: ApplicationRead): ApplicationSummary {
  return {
    id: application.id,
    company: application.company,
    position: application.position,
    status: application.status,
    nextInterviewAt: application.next_interview?.scheduled_at ?? null,
  };
}

// The API's page size limit. With no pagination yet, the list shows the first 100.
const LIST_LIMIT = 100;

/** The signed-in User's Job Applications, newest first, optionally only one Status. */
export async function listApplications(status?: ApplicationStatus): Promise<ApplicationSummary[]> {
  const api = await authedApi();
  const { data, response } = await api.GET("/applications", {
    params: { query: { status, limit: LIST_LIMIT } },
  });
  if (!data) {
    failedResponse(response, "/applications");
  }
  return data.map(toSummary);
}

/** A status it can change to now. The API decides them, and which ones have no way back. */
export type StatusOption = { status: ApplicationStatus; isFinal: boolean };

/** What the detail's summary shows. */
export type ApplicationDetail = {
  id: number;
  company: string;
  position: string;
  status: ApplicationStatus;
  jobUrl: string | null;
  statusOptions: StatusOption[];
  /** In a final status: nothing else can happen to it. */
  isClosed: boolean;
};

/**
 * One Job Application, or null when it doesn't exist for this User (see meansNotFound).
 * The API answers 404 for another User's too, so nobody can tell whether an id is taken.
 */
export async function getApplication(id: number): Promise<ApplicationDetail | null> {
  const api = await authedApi();
  const { data, response } = await api.GET("/applications/{application_id}", {
    params: { path: { application_id: id } },
  });
  if (meansNotFound(response)) {
    return null;
  }
  if (!data) {
    failedResponse(response, `/applications/${id}`);
  }
  const { company, position, status, job_url, allowed_statuses } = data;
  return {
    id: data.id,
    company,
    position,
    status,
    jobUrl: job_url,
    statusOptions: allowed_statuses.map((option) => ({
      status: option.status,
      isFinal: option.is_final,
    })),
    // The API says so by offering no status to change to: which ones are final is its rule.
    isClosed: allowed_statuses.length === 0,
  };
}
