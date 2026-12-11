import { beforeEach, describe, expect, it, vi } from "vitest";

import { register, signIn, signOut } from "./actions";
import { logIn, registerUser } from "./api";
import { endSession, startSession } from "./session";

vi.mock("./api", () => ({ logIn: vi.fn(), registerUser: vi.fn() }));
vi.mock("./session", () => ({ startSession: vi.fn(), endSession: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const EMPTY = { error: null, email: "" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => data.set(name, value));
  return data;
}

beforeEach(() => vi.clearAllMocks());

describe("signIn", () => {
  it("starts the session and goes home", async () => {
    vi.mocked(logIn).mockResolvedValue({ token: "jwt" });

    const signingIn = signIn(EMPTY, form({ email: " ana@example.com ", password: "s3cret-pass" }));

    await expect(signingIn).rejects.toThrow("redirect:/applications");
    expect(logIn).toHaveBeenCalledWith("ana@example.com", "s3cret-pass");
    expect(startSession).toHaveBeenCalledWith("jwt");
  });

  it("keeps the email and shows the error when the API says no", async () => {
    vi.mocked(logIn).mockResolvedValue({ error: "Incorrect email or password." });

    const state = await signIn(EMPTY, form({ email: "ana@example.com", password: "wrong" }));

    expect(state).toEqual({ error: "Incorrect email or password.", email: "ana@example.com" });
    expect(startSession).not.toHaveBeenCalled();
  });
});

describe("register", () => {
  const fields = { full_name: "Ana", email: "ana@example.com", password: "s3cret-pass" };

  it("creates the account, signs in with it and goes home", async () => {
    vi.mocked(registerUser).mockResolvedValue({});
    vi.mocked(logIn).mockResolvedValue({ token: "jwt" });

    await expect(register(EMPTY, form(fields))).rejects.toThrow("redirect:/applications");
    expect(registerUser).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "s3cret-pass",
      fullName: "Ana",
    });
    expect(startSession).toHaveBeenCalledWith("jwt");
  });

  it("stops at the first error, keeping the email", async () => {
    vi.mocked(registerUser).mockResolvedValue({ error: "That email already has an account." });

    const state = await register(EMPTY, form(fields));

    expect(state).toEqual({ error: "That email already has an account.", email: fields.email });
    expect(logIn).not.toHaveBeenCalled();
  });

  it("reports a failed sign in right after creating the account", async () => {
    vi.mocked(registerUser).mockResolvedValue({});
    vi.mocked(logIn).mockResolvedValue({ error: "Can't reach the server." });

    const state = await register(EMPTY, form(fields));

    expect(state.error).toBe("Can't reach the server.");
    expect(startSession).not.toHaveBeenCalled();
  });
});

describe("signOut", () => {
  it("ends the session and goes to sign in", async () => {
    await expect(signOut()).rejects.toThrow("redirect:/sign-in");
    expect(endSession).toHaveBeenCalled();
  });
});
