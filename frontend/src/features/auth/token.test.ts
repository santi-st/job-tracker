import { describe, expect, it } from "vitest";

import { tokenExpiry } from "./token";

// A JWT is three base64url parts: header.payload.signature. Only the payload matters here.
function jwtWithPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `header.${encoded}.signature`;
}

describe("tokenExpiry", () => {
  it("reads the expiry the API wrote into the token", () => {
    const token = jwtWithPayload({ sub: "1", exp: 4_102_444_800 });

    expect(tokenExpiry(token)).toEqual(new Date("2100-01-01T00:00:00Z"));
  });

  it.each([
    ["no exp claim", jwtWithPayload({ sub: "1" })],
    ["a payload that isn't JSON", "header.bm90LWpzb24.signature"],
    ["not a JWT at all", "garbage"],
  ])("gives up on %s instead of throwing", (_, token) => {
    expect(tokenExpiry(token)).toBeUndefined();
  });
});
