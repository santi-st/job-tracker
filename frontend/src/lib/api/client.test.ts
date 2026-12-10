import { afterEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "./client";

function fakeFetch() {
  const fetch = vi.fn(async (_request: Request) => Response.json({ id: 1 }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function sentRequest(fetch: ReturnType<typeof fakeFetch>): Request {
  return fetch.mock.calls[0][0];
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("apiClient", () => {
  it("calls the API at API_URL", async () => {
    vi.stubEnv("API_URL", "http://api:8000");
    const fetch = fakeFetch();

    await apiClient().GET("/auth/me");

    expect(sentRequest(fetch).url).toBe("http://api:8000/auth/me");
  });

  it("sends the token as a Bearer header", async () => {
    const fetch = fakeFetch();

    await apiClient("abc").GET("/auth/me");

    expect(sentRequest(fetch).headers.get("Authorization")).toBe("Bearer abc");
  });

  it("sends no Authorization header without a token", async () => {
    const fetch = fakeFetch();

    await apiClient().GET("/auth/me");

    expect(sentRequest(fetch).headers.has("Authorization")).toBe(false);
  });
});
