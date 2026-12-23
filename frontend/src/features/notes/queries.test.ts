import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken } from "@/features/auth/session";

import { apiAnswers } from "../../../test/api";

import { listNotes } from "./queries";

vi.mock("@/features/auth/session", () => ({ readSessionToken: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const note = (id: number, body: string) => ({
  id,
  application_id: 7,
  body,
  created_at: "2026-12-10T14:15:00Z",
  updated_at: "2026-12-11T09:00:00Z",
});

beforeEach(() => vi.mocked(readSessionToken).mockResolvedValue("jwt"));
afterEach(() => vi.unstubAllGlobals());

describe("listNotes", () => {
  it("returns that Job Application's Notes in the API's order, newest first", async () => {
    const fetch = apiAnswers(200, [note(2, "Second call"), note(1, "First call")]);

    expect(await listNotes(7)).toEqual([
      { id: 2, body: "Second call", createdAt: "2026-12-10T14:15:00Z" },
      { id: 1, body: "First call", createdAt: "2026-12-10T14:15:00Z" },
    ]);
    expect(new URL(fetch.mock.calls[0][0].url).pathname).toBe("/applications/7/notes");
  });

  it("is null when the Job Application doesn't exist for this User", async () => {
    apiAnswers(404, { code: "job_application_not_found", detail: "Job Application not found" });

    expect(await listNotes(7)).toBeNull();
  });

  it("throws on a real failure, for error.tsx", async () => {
    apiAnswers(500, { detail: "Internal Server Error" });

    await expect(listNotes(7)).rejects.toThrow("500");
  });
});
