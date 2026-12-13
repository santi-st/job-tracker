import { vi } from "vitest";

/**
 * Makes the API answer `status` with `body` as JSON (no body for a 204, which can't have one): fetch is replaced for the test (undo
 * it with vi.unstubAllGlobals()). Returns the fake, so a test can look at what was sent.
 */
export function apiAnswers(status: number, body?: unknown) {
  const fetch = vi.fn(async (_request: Request) =>
    body === undefined ? new Response(null, { status }) : Response.json(body, { status }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
