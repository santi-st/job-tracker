import { afterEach, describe, expect, it, vi } from "vitest";

import { displayTimeZone, formatDateTime } from "./dates";

afterEach(() => vi.unstubAllEnvs());

describe("formatDateTime", () => {
  it("uses the wireframe's short format", () => {
    expect(formatDateTime("2026-12-10T18:00:00Z", "UTC")).toBe("Thu 10 Dec, 18:00");
  });

  it("shows the time in the given zone, not in UTC", () => {
    // 18:00 UTC is 15:00 in Buenos Aires (UTC-3).
    expect(formatDateTime("2026-12-10T18:00:00Z", "America/Argentina/Buenos_Aires")).toBe(
      "Thu 10 Dec, 15:00",
    );
  });

  it("can add the year, for dates that may be far away (an interview history)", () => {
    expect(formatDateTime("2026-12-10T18:00:00Z", "UTC", { withYear: true })).toBe(
      "Thu 10 Dec 2026, 18:00",
    );
  });
});

describe("displayTimeZone", () => {
  it("comes from TIME_ZONE", () => {
    vi.stubEnv("TIME_ZONE", "America/Argentina/Buenos_Aires");

    expect(displayTimeZone()).toBe("America/Argentina/Buenos_Aires");
  });

  it("falls back to UTC, so a missing setting never breaks a page", () => {
    vi.stubEnv("TIME_ZONE", "");

    expect(displayTimeZone()).toBe("UTC");
  });
});
