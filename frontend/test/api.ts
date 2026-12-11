import { vi } from "vitest";

/**
 * Makes the API answer `status` with `body` as JSON: fetch is replaced for the test (undo
 * it with vi.unstubAllGlobals()). Returns the fake, so a test can look at what was sent.
 */
export function apiAnswers(status: number, body: unknown) {
  const fetch = vi.fn(async (_request: Request) => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
