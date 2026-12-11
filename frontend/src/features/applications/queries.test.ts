import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken } from "@/features/auth/session";

import { listApplications } from "./queries";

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
  next_interview: {
    id: 3,
    application_id: 7,
    scheduled_at: "2026-12-10T18:00:00Z",
    status: "scheduled",
    created_at: "2026-12-02T12:00:00Z",
    updated_at: "2026-12-02T12:00:00Z",
  },
};

function apiAnswers(status: number, body: unknown) {
  const fetch = vi.fn(async (_request: Request) => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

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
