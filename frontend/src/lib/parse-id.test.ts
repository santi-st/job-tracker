import { describe, expect, it } from "vitest";

import { parseId } from "./parse-id";

describe("parseId", () => {
  it("reads a positive whole number", () => {
    expect(parseId("7")).toBe(7);
  });

  // Which numbers can exist (from 1 up to a Postgres integer) is the API's rule: it answers
  // 422 for the rest, which the queries treat as not found.
  it.each(["abc", "-3", "7.5", "7abc", ""])(
    "rejects %j, which isn't an id at all, so the page answers 404 without asking the API",
    (value) => {
      expect(parseId(value)).toBeUndefined();
    },
  );
});
