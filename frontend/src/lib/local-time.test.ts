import { describe, expect, it } from "vitest";

import { timeZoneLabel, toInstant, toLocalFields } from "./local-time";

const BUENOS_AIRES = "America/Argentina/Buenos_Aires";
const MADRID = "Europe/Madrid";

describe("toInstant", () => {
  it("reads the date and time in the given zone, not in the server's", () => {
    expect(toInstant("2026-12-10", "15:00", BUENOS_AIRES)).toBe("2026-12-10T18:00:00Z");
    expect(toInstant("2026-12-10", "15:00", "UTC")).toBe("2026-12-10T15:00:00Z");
  });

  it("can fall on another day in UTC", () => {
    expect(toInstant("2026-12-10", "22:30", BUENOS_AIRES)).toBe("2026-12-11T01:30:00Z");
  });

  it("uses the offset of that date, where the clocks change during the year", () => {
    expect(toInstant("2026-01-15", "15:00", MADRID)).toBe("2026-01-15T14:00:00Z");
    expect(toInstant("2026-07-15", "15:00", MADRID)).toBe("2026-07-15T13:00:00Z");
  });

  // On 29 March 2026 Madrid goes from 02:00 (UTC+1) to 03:00 (UTC+2).
  it("gets the hours around a clock change right", () => {
    expect(toInstant("2026-03-29", "01:30", MADRID)).toBe("2026-03-29T00:30:00Z");
    expect(toInstant("2026-03-29", "03:30", MADRID)).toBe("2026-03-29T01:30:00Z");
  });

  it("moves a time the clocks skipped to the next one that exists", () => {
    // 02:30 never happened that day: an hour later, 03:30.
    expect(toInstant("2026-03-29", "02:30", MADRID)).toBe("2026-03-29T01:30:00Z");
    // The same west of Greenwich, where New York skipped 02:30 on 8 March.
    expect(toInstant("2026-03-08", "02:30", "America/New_York")).toBe("2026-03-08T07:30:00Z");
  });

  it.each([
    ["a blank date", "", "15:00"],
    ["a blank time", "2026-12-10", ""],
    ["a day that doesn't exist", "2026-02-31", "15:00"],
    ["something else", "tomorrow", "15:00"],
  ])("is null for %s", (_, date, time) => {
    expect(toInstant(date, time, "UTC")).toBeNull();
  });
});

describe("toLocalFields", () => {
  it("is what the date and time inputs show for that instant", () => {
    expect(toLocalFields("2026-12-11T01:30:00Z", BUENOS_AIRES)).toEqual({
      date: "2026-12-10",
      time: "22:30",
    });
  });

  it("gives back the same instant, so saving without changes changes nothing", () => {
    const iso = "2026-07-15T13:00:00Z";
    const { date, time } = toLocalFields(iso, MADRID);

    expect(toInstant(date, time, MADRID)).toBe(iso);
  });
});

describe("timeZoneLabel", () => {
  const now = new Date("2026-12-10T12:00:00Z");

  it("names the city and its offset (wireframe 5.1)", () => {
    expect(timeZoneLabel(BUENOS_AIRES, now)).toBe("Buenos Aires (GMT-3)");
  });

  it("is just UTC for UTC", () => {
    expect(timeZoneLabel("UTC", now)).toBe("UTC");
  });
});
