// @vitest-environment node
import { getRedirectUrl, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { config, proxy } from "./proxy";

const DETAIL = "http://localhost:3000/applications/7";

function request({ method = "GET", cookie = "" } = {}) {
  return new NextRequest(DETAIL, { method, headers: { cookie } });
}

describe("proxy", () => {
  it("sends a visitor without a session to sign in", () => {
    expect(getRedirectUrl(proxy(request()))).toBe("http://localhost:3000/sign-in");
  });

  it("lets a request with a session through, whatever the token: the API is who checks it", () => {
    expect(getRedirectUrl(proxy(request({ cookie: "session=any" })))).toBeNull();
  });

  it("leaves Server Actions alone: they are POSTs, and check the session themselves", () => {
    expect(getRedirectUrl(proxy(request({ method: "POST" })))).toBeNull();
  });
});

describe("the pages it runs on", () => {
  it.each([
    ["/applications", true],
    ["/applications?status=offer", true],
    ["/applications/7/interviews/new", true],
    ["/sign-in", false],
    ["/register", false],
    ["/_next/static/chunks/main.js", false],
  ])("%s: %s", (url, runs) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(runs);
  });
});
