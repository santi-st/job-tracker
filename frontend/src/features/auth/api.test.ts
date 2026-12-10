import { afterEach, describe, expect, it, vi } from "vitest";

import { logIn, registerUser } from "./api";

function apiAnswers(status: number, body: object) {
  const fetch = vi.fn(async (_request: Request) => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function sentRequest(fetch: ReturnType<typeof apiAnswers>): Request {
  return fetch.mock.calls[0][0];
}

afterEach(() => vi.unstubAllGlobals());

describe("logIn", () => {
  it("sends the credentials as an OAuth2 form, with the email as username", async () => {
    const fetch = apiAnswers(200, { access_token: "jwt", token_type: "bearer" });

    await logIn("ana@example.com", "s3cret-pass");

    const request = sentRequest(fetch);
    expect(request.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(await request.text()).toBe("username=ana%40example.com&password=s3cret-pass&scope=");
  });

  it("returns the token", async () => {
    apiAnswers(200, { access_token: "jwt", token_type: "bearer" });

    expect(await logIn("ana@example.com", "s3cret-pass")).toEqual({ token: "jwt" });
  });

  it("explains wrong credentials without saying which field is wrong", async () => {
    apiAnswers(401, { code: "invalid_credentials", detail: "Invalid email or password" });

    expect(await logIn("ana@example.com", "wrong")).toEqual({
      error: "Incorrect email or password.",
    });
  });

  it("says the server is unreachable when the request itself fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("fetch failed"))),
    );

    expect(await logIn("ana@example.com", "s3cret-pass")).toEqual({
      error: "Can't reach the server. Try again in a moment.",
    });
  });
});

describe("registerUser", () => {
  it("sends a JSON body, without full_name when it was left empty", async () => {
    const fetch = apiAnswers(201, { id: 1 });

    await registerUser({ email: "ana@example.com", password: "s3cret-pass", fullName: "" });

    expect(await sentRequest(fetch).json()).toEqual({
      email: "ana@example.com",
      password: "s3cret-pass",
    });
  });

  it("succeeds without data to return", async () => {
    apiAnswers(201, { id: 1 });

    expect(
      await registerUser({ email: "ana@example.com", password: "s3cret-pass", fullName: "Ana" }),
    ).toEqual({});
  });

  it("explains an email that already has an account", async () => {
    apiAnswers(409, { code: "email_already_registered", detail: "Email already registered" });

    const result = await registerUser({ email: "ana@example.com", password: "x", fullName: "" });

    expect(result).toEqual({ error: "That email already has an account. Sign in instead." });
  });

  it("explains a rejected email or password", async () => {
    apiAnswers(422, { code: "validation_error", detail: "Invalid request", errors: [] });

    const result = await registerUser({ email: "ana", password: "short", fullName: "" });

    expect(result).toEqual({
      error: "Check the email, and that the password has between 8 and 128 characters.",
    });
  });

  it("falls back to a generic message for anything else", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    const result = await registerUser({ email: "ana@example.com", password: "x", fullName: "" });

    expect(result).toEqual({ error: "Something went wrong. Try again." });
  });
});
