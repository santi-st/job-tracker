import { describe, expect, it } from "vitest";

import { APPLICATION_STATUSES, applicationStatusDisplay } from "./application-status";

describe("applicationStatusDisplay", () => {
  it("gives every API status a visible label", () => {
    const labels = APPLICATION_STATUSES.map((status) => applicationStatusDisplay(status).label);

    expect(labels).toEqual([
      "Applied",
      "Interviewing",
      "Offer",
      "Accepted",
      "Rejected",
      "Withdrawn",
    ]);
  });

  it("uses the design's colors: rejected is red, withdrawn is gray", () => {
    expect(applicationStatusDisplay("rejected").tone).toBe("red");
    expect(applicationStatusDisplay("withdrawn").tone).toBe("gray");
  });
});
