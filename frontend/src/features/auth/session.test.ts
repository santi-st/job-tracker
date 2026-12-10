import { beforeEach, describe, expect, it, vi } from "vitest";

import { endSession, readSessionToken, startSession } from "./session";

// next/headers only works inside a real request: replace the cookie jar with a fake one.
const jar = { get: vi.fn(), set: vi.fn(), delete: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => jar }));

const TOKEN = `header.${Buffer.from(JSON.stringify({ exp: 4_102_444_800 })).toString("base64url")}.sig`;

beforeEach(() => vi.clearAllMocks());

describe("startSession", () => {
  it("stores the token where browser JavaScript can't read it", async () => {
    await startSession(TOKEN);

    const [name, value, options] = jar.set.mock.calls[0];
    expect([name, value]).toEqual(["session", TOKEN]);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });

  it("makes the cookie expire together with the token", async () => {
    await startSession(TOKEN);

    expect(jar.set.mock.calls[0][2].expires).toEqual(new Date("2100-01-01T00:00:00Z"));
  });

  it("only requires HTTPS in production, so it works on localhost", async () => {
    await startSession(TOKEN);

    expect(jar.set.mock.calls[0][2].secure).toBe(false);
  });
});

describe("readSessionToken", () => {
  it("returns the stored token", async () => {
    jar.get.mockReturnValue({ value: TOKEN });

    expect(await readSessionToken()).toBe(TOKEN);
  });

  it("returns undefined when nobody signed in", async () => {
    jar.get.mockReturnValue(undefined);

    expect(await readSessionToken()).toBeUndefined();
  });
});

describe("endSession", () => {
  it("deletes the cookie", async () => {
    await endSession();

    expect(jar.delete).toHaveBeenCalledWith("session");
  });
});
