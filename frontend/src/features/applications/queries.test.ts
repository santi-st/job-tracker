import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken } from "@/features/auth/session";

import { apiAnswers } from "../../../test/api";

import { getApplication, listApplications } from "./queries";

vi.mock("@/features/auth/session", () => ({ readSessionToken: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const ACME = {
  id: 7,
  company: "Acme Data",
  position: "Senior Fullstack Engineer",
  status: "interviewing",
  job_url: null,
  created_at: "2026-12-01T12:00:00Z",
  updated_at: "2026-12-01T12:00:00Z",
  allowed_statuses: [
    { status: "offer", is_final: false },
    { status: "rejected", is_final: true },
  ],
  next_interview: {
    id: 3,
    application_id: 7,
    scheduled_at: "2026-12-10T18:00:00Z",
    status: "scheduled",
    created_at: "2026-12-02T12:00:00Z",
    updated_at: "2026-12-02T12:00:00Z",
  },
};

beforeEach(() => vi.mocked(readSessionToken).mockResolvedValue("jwt"));
afterEach(() => vi.unstubAllGlobals());

describe("listApplications", () => {
  it("returns what the cards show, with the next interview's date", async () => {
    apiAnswers(200, [ACME, { ...ACME, id: 8, status: "applied", next_interview: null }]);

    expect(await listApplications()).toEqual([
      {
        id: 7,
        company: "Acme Data",
        position: "Senior Fullstack Engineer",
        status: "interviewing",
        nextInterviewAt: "2026-12-10T18:00:00Z",
      },
      {
        id: 8,
        company: "Acme Data",
        position: "Senior Fullstack Engineer",
        status: "applied",
        nextInterviewAt: null,
      },
    ]);
  });

  it("asks the API for one status only when filtering", async () => {
    const fetch = apiAnswers(200, []);

    await listApplications("offer");

    const url = new URL(fetch.mock.calls[0][0].url);
    expect(url.pathname).toBe("/applications");
    expect(url.searchParams.get("status")).toBe("offer");
    expect(fetch.mock.calls[0][0].headers.get("Authorization")).toBe("Bearer jwt");
  });

  it("asks for every status when not filtering", async () => {
    const fetch = apiAnswers(200, []);

    await listApplications();

    expect(new URL(fetch.mock.calls[0][0].url).searchParams.has("status")).toBe(false);
  });

  it("sends an expired session to sign in", async () => {
    apiAnswers(401, { code: "not_authenticated", detail: "Not authenticated" });

    await expect(listApplications()).rejects.toThrow("redirect:/sign-in");
  });

  it("lets error.tsx handle any other failure", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    await expect(listApplications()).rejects.toThrow("The API answered 500 to /applications");
  });
});

describe("getApplication", () => {
  it("returns what the detail shows", async () => {
    apiAnswers(200, { ...ACME, job_url: "https://example.com/jobs/1" });

    expect(await getApplication(7)).toEqual({
      id: 7,
      company: "Acme Data",
      position: "Senior Fullstack Engineer",
      status: "interviewing",
      jobUrl: "https://example.com/jobs/1",
      statusOptions: [
        { status: "offer", isFinal: false },
        { status: "rejected", isFinal: true },
      ],
      isClosed: false,
    });
  });

  it("is closed when the API allows no other status", async () => {
    apiAnswers(200, { ...ACME, status: "rejected", allowed_statuses: [] });

    expect(await getApplication(7)).toMatchObject({ isClosed: true });
  });

  it("asks for that one Job Application", async () => {
    const fetch = apiAnswers(200, ACME);

    await getApplication(7);

    expect(new URL(fetch.mock.calls[0][0].url).pathname).toBe("/applications/7");
  });

  it("is null when it doesn't exist, or belongs to someone else (both are a 404)", async () => {
    apiAnswers(404, { code: "job_application_not_found", detail: "Job Application not found" });

    expect(await getApplication(7)).toBeNull();
  });

  it("is null for an id the API can't store (a 422), like 0 or a huge number", async () => {
    apiAnswers(422, { code: "validation_error", detail: "Invalid input" });

    expect(await getApplication(0)).toBeNull();
  });

  it("lets error.tsx handle any other failure", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    await expect(getApplication(7)).rejects.toThrow("The API answered 500 to /applications/7");
  });
});
