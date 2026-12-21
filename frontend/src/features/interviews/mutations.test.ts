import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken } from "@/features/auth/session";

import { apiAnswers } from "../../../test/api";

import { changeInterviewStatus, rescheduleInterview, scheduleInterview } from "./mutations";

vi.mock("@/features/auth/session", () => ({ readSessionToken: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const VALUES = { date: "2026-12-10", time: "15:00" };

beforeEach(() => {
  vi.mocked(readSessionToken).mockResolvedValue("jwt");
  vi.stubEnv("TIME_ZONE", "America/Argentina/Buenos_Aires");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** That it sent a PATCH to interview 3 of Job Application 7, with this body only. */
async function expectPatchOfInterview3(fetch: ReturnType<typeof apiAnswers>, body: unknown) {
  const request = fetch.mock.calls[0][0];
  expect(request.method).toBe("PATCH");
  expect(new URL(request.url).pathname).toBe("/applications/7/interviews/3");
  expect(await request.json()).toEqual(body);
}

describe("scheduleInterview", () => {
  it("sends the exact instant, reading the form in the User's time zone", async () => {
    const fetch = apiAnswers(201, { id: 3 });

    expect(await scheduleInterview(7, VALUES)).toBeNull();

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/applications/7/interviews");
    expect(await request.json()).toEqual({ scheduled_at: "2026-12-10T18:00:00Z" });
  });

  it.each([
    [
      { date: "", time: "" },
      { date: "enter the date.", time: "enter the time." },
    ],
    [{ date: "2026-12-10", time: "" }, { time: "enter the time." }],
    [{ date: "2026-02-31", time: "15:00" }, { date: "enter a date that exists." }],
  ])("can't build an instant from %j, so it asks nothing of the API", async (values, errors) => {
    const fetch = apiAnswers(201, { id: 3 });

    expect(await scheduleInterview(7, values)).toEqual({ error: null, fieldErrors: errors });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("points at the date when the API doesn't take it", async () => {
    apiAnswers(422, { code: "validation_error", detail: "Invalid request", errors: [] });

    expect(await scheduleInterview(7, VALUES)).toMatchObject({
      fieldErrors: { date: "enter a date that exists." },
    });
  });

  it("says the Job Application was closed in the meantime", async () => {
    apiAnswers(409, { code: "application_closed", detail: "Cannot schedule" });

    expect(await scheduleInterview(7, VALUES)).toEqual({
      error: "This Job Application is closed: interviews can't be scheduled.",
      fieldErrors: {},
      outdated: true,
    });
  });

  it("reports any other failure", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    expect(await scheduleInterview(7, VALUES)).toEqual({
      error: "Something went wrong. Try again.",
      fieldErrors: {},
    });
  });

  it("reports an unreachable API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    expect(await scheduleInterview(7, VALUES)).toMatchObject({
      error: "Can't reach the server. Try again in a moment.",
    });
  });
});

describe("rescheduleInterview", () => {
  it("changes the date and nothing else", async () => {
    const fetch = apiAnswers(200, { id: 3 });

    expect(await rescheduleInterview({ applicationId: 7, interviewId: 3 }, VALUES)).toBeNull();

    await expectPatchOfInterview3(fetch, { scheduled_at: "2026-12-10T18:00:00Z" });
  });

  it.each([
    [404, "interview_not_found", "This interview doesn't exist anymore."],
    [404, "job_application_not_found", "This Job Application doesn't exist anymore."],
    [409, "interview_not_scheduled", "Only a scheduled interview can be rescheduled."],
  ])("explains a %i %s", async (status, code, error) => {
    apiAnswers(status, { code, detail: "for developers" });

    expect(await rescheduleInterview({ applicationId: 7, interviewId: 3 }, VALUES)).toMatchObject({
      error,
      outdated: true,
    });
  });
});

describe("changeInterviewStatus", () => {
  const ids = { applicationId: 7, interviewId: 3 };

  it("sends the status and nothing else", async () => {
    const fetch = apiAnswers(200, { id: 3 });

    expect(await changeInterviewStatus(ids, "completed")).toBeNull();

    await expectPatchOfInterview3(fetch, { status: "completed" });
  });

  it("says the page is outdated when the status had already changed", async () => {
    apiAnswers(409, { code: "invalid_status_transition", detail: "for developers" });

    expect(await changeInterviewStatus(ids, "completed")).toEqual({
      error: "The interview had already changed. This is how it is now.",
      fieldErrors: {},
      outdated: true,
    });
  });

  it("reports an unreachable API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    expect(await changeInterviewStatus(ids, "completed")).toMatchObject({
      error: "Can't reach the server. Try again in a moment.",
    });
  });
});
