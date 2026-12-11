import { describe, expect, it } from "vitest";

import { parseApplicationId, parseStatusFilter } from "./url-params";

describe("parseStatusFilter", () => {
  it("accepts a status the API knows", () => {
    expect(parseStatusFilter("offer")).toBe("offer");
  });

  it.each([
    ["nothing", undefined],
    ["an empty value (the 'All' option)", ""],
    ["an unknown status typed in the URL", "hired"],
    ["a repeated parameter", ["offer", "rejected"]],
  ])("means no filter for %s", (_, value) => {
    expect(parseStatusFilter(value)).toBeUndefined();
  });
});

describe("parseApplicationId", () => {
  it("reads a positive whole number", () => {
    expect(parseApplicationId("7")).toBe(7);
  });

  // Which numbers can exist (from 1 up to a Postgres integer) is the API's rule: it answers
  // 422 for the rest, which getApplication treats as not found.
  it.each(["abc", "-3", "7.5", "7abc", ""])(
    "rejects %j, which isn't an id at all, so the page answers 404 without asking the API",
    (value) => {
      expect(parseApplicationId(value)).toBeUndefined();
    },
  );
});
