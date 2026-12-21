import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken } from "@/features/auth/session";

import { apiAnswers } from "../../../test/api";

import { getInterview, listInterviews } from "./queries";

vi.mock("@/features/auth/session", () => ({ readSessionToken: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const interview = (id: number, scheduledAt: string, status = "scheduled") => ({
  id,
  application_id: 7,
  scheduled_at: scheduledAt,
  status,
  created_at: "2026-11-01T12:00:00Z",
  updated_at: "2026-11-01T12:00:00Z",
  allowed_statuses: status === "scheduled" ? ["completed", "cancelled"] : ["scheduled"],
  can_reschedule: status === "scheduled",
});
const SCHEDULED_ACTIONS = { statusOptions: ["completed", "cancelled"], canReschedule: true };

beforeEach(() => vi.mocked(readSessionToken).mockResolvedValue("jwt"));
afterEach(() => vi.unstubAllGlobals());

describe("listInterviews", () => {
  it("returns them newest first, as the wireframe lists them (the API sends oldest first)", async () => {
    apiAnswers(200, [
      interview(1, "2026-11-20T13:00:00Z", "completed"),
      interview(2, "2026-12-10T18:00:00Z"),
    ]);

    expect(await listInterviews(7)).toEqual([
      { id: 2, scheduledAt: "2026-12-10T18:00:00Z", status: "scheduled", ...SCHEDULED_ACTIONS },
      {
        id: 1,
        scheduledAt: "2026-11-20T13:00:00Z",
        status: "completed",
        // What it allows comes from the API, as it is.
        statusOptions: ["scheduled"],
        canReschedule: false,
      },
    ]);
  });

  it("asks for that Job Application's Interviews", async () => {
    const fetch = apiAnswers(200, []);

    await listInterviews(7);

    expect(new URL(fetch.mock.calls[0][0].url).pathname).toBe("/applications/7/interviews");
  });

  it("is null when the Job Application doesn't exist for this User", async () => {
    apiAnswers(404, { code: "job_application_not_found", detail: "Job Application not found" });

    expect(await listInterviews(7)).toBeNull();
  });

  it("is null for an id the API can't store (a 422), as getApplication treats it", async () => {
    apiAnswers(422, { code: "validation_error", detail: "Invalid input" });

    expect(await listInterviews(0)).toBeNull();
  });

  it("lets error.tsx handle any other failure", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    await expect(listInterviews(7)).rejects.toThrow(
      "The API answered 500 to /applications/7/interviews",
    );
  });
});

describe("getInterview", () => {
  const ids = { applicationId: 7, interviewId: 2 };

  it("returns that Interview of that Job Application", async () => {
    const fetch = apiAnswers(200, interview(2, "2026-12-10T18:00:00Z"));

    expect(await getInterview(ids)).toEqual({
      id: 2,
      scheduledAt: "2026-12-10T18:00:00Z",
      status: "scheduled",
      ...SCHEDULED_ACTIONS,
    });
    expect(new URL(fetch.mock.calls[0][0].url).pathname).toBe("/applications/7/interviews/2");
  });

  it("is null when it doesn't exist for this User", async () => {
    apiAnswers(404, { code: "interview_not_found", detail: "Interview not found" });

    expect(await getInterview(ids)).toBeNull();
  });

  it("lets error.tsx handle any other failure", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    await expect(getInterview(ids)).rejects.toThrow(
      "The API answered 500 to /applications/7/interviews/2",
    );
  });
});
