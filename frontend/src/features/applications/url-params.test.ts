import { describe, expect, it } from "vitest";

import { parseStatusFilter } from "./url-params";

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
