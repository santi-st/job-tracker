import { describe, expect, it } from "vitest";

import { interviewStatusDisplay } from "./interview-status";

describe("interviewStatusDisplay", () => {
  it.each([
    ["scheduled", "Scheduled", "blue"],
    ["completed", "Completed", "green"],
    ["cancelled", "Cancelled", "gray"],
  ] as const)("shows %s as %s, in the design's %s", (status, label, tone) => {
    expect(interviewStatusDisplay(status)).toEqual({ label, tone });
  });
});
