import { describe, expect, it } from "vitest";

import { awaitsOutcome, offeredStatuses } from "./rules";

const NOW = new Date("2026-12-11T12:00:00Z");

describe("awaitsOutcome", () => {
  it("asks about a scheduled Interview whose date has passed: it may or may not have happened", () => {
    expect(awaitsOutcome({ status: "scheduled", scheduledAt: "2026-11-30T14:00:00Z" }, NOW)).toBe(
      true,
    );
  });

  it("doesn't ask about one still ahead", () => {
    expect(awaitsOutcome({ status: "scheduled", scheduledAt: "2026-12-12T14:00:00Z" }, NOW)).toBe(
      false,
    );
  });

  it.each(["completed", "cancelled"] as const)("doesn't ask once it's %s", (status) => {
    expect(awaitsOutcome({ status, scheduledAt: "2026-11-30T14:00:00Z" }, NOW)).toBe(false);
  });
});

describe("offeredStatuses", () => {
  const scheduled = (scheduledAt: string) => ({
    scheduledAt,
    statusOptions: ["completed", "cancelled"] as const,
  });

  it("offers what the API allows", () => {
    expect(offeredStatuses(scheduled("2026-11-30T14:00:00Z"), NOW)).toEqual([
      "completed",
      "cancelled",
    ]);
  });

  it("doesn't offer completing one that hasn't happened yet (wireframe 3.1)", () => {
    expect(offeredStatuses(scheduled("2026-12-12T14:00:00Z"), NOW)).toEqual(["cancelled"]);
  });
});
