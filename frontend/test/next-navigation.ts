import { vi } from "vitest";

// Stand-in for next/navigation in tests: vi.mock("next/navigation", () => import(...)).
// The real redirect() throws to stop rendering or an action; this one throws too, with
// the URL in the message, so a test can assert where it went.
export const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});

// notFound() also throws, to render the nearest not-found.tsx.
export const notFound = vi.fn(() => {
  throw new Error("notFound");
});
