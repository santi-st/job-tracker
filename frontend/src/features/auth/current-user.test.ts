import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCurrentUser } from "./current-user";
import { readSessionToken } from "./session";

vi.mock("./session", () => ({ readSessionToken: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

function apiAnswers(status: number, body: object) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(body, { status })),
  );
}

beforeEach(() => vi.mocked(readSessionToken).mockResolvedValue("jwt"));
afterEach(() => vi.unstubAllGlobals());

describe("getCurrentUser", () => {
  it("returns only what the interface shows", async () => {
    apiAnswers(200, {
      id: 1,
      email: "ana@example.com",
      full_name: "Ana",
      created_at: "2026-12-01T00:00:00Z",
    });

    expect(await getCurrentUser()).toEqual({ email: "ana@example.com", fullName: "Ana" });
  });

  it("sends a visitor without a session to sign in, without calling the API", async () => {
    vi.mocked(readSessionToken).mockResolvedValue(undefined);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    await expect(getCurrentUser()).rejects.toThrow("redirect:/sign-in");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("sends an expired or invalid session to sign in", async () => {
    apiAnswers(401, { code: "not_authenticated", detail: "Not authenticated" });

    await expect(getCurrentUser()).rejects.toThrow("redirect:/sign-in");
  });

  it("doesn't sign the User out when the API fails: it's an error, not a logout", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    await expect(getCurrentUser()).rejects.toThrow("The API answered 500");
  });
});
