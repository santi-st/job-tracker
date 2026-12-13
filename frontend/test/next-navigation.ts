import { vi } from "vitest";

// Stand-in for next/navigation in tests: vi.mock("next/navigation", () => import(...)).
// The real redirect() throws to stop rendering or an action; this one throws too, with
// the URL in the message, so a test can assert where it went.
export const redirect = vi.fn((url: string, _type?: "push" | "replace") => {
  throw new Error(`redirect:${url}`);
});

// notFound() also throws, to render the nearest not-found.tsx.
export const notFound = vi.fn(() => {
  throw new Error("notFound");
});

// bfcacheId is new on every visit to a page, except with the browser's back and forward.
export const useRouter = vi.fn(() => ({ bfcacheId: "visit-1" }));
