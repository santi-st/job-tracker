import "server-only";

import { apiClient } from "@/lib/api/client";

/** Either what the call produced, or a message ready to show the User. */
type Result<T> = (T & { error?: undefined }) | { error: string };

// API error codes (api/app/core/errors.py) → what the User reads. Wording from the
// wireframes: a sign in error never says which field is wrong.
const MESSAGES: Record<string, string> = {
  invalid_credentials: "Incorrect email or password.",
  email_already_registered: "That email already has an account. Sign in instead.",
  validation_error: "Check the email, and that the password has between 8 and 128 characters.",
};
const GENERIC = "Something went wrong. Try again.";
const UNREACHABLE = "Can't reach the server. Try again in a moment.";

function codeOf(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : undefined;
}

/**
 * Runs an API call and turns every way it can fail into a message. openapi-fetch puts the
 * body in `data` on a 2xx and in `error` otherwise; a thrown error means there was no
 * answer at all (API down, network).
 */
async function call<T>(
  request: () => Promise<{ data?: T; error?: unknown }>,
): Promise<{ data: T } | { error: string }> {
  try {
    const { data, error } = await request();
    if (error !== undefined) {
      return { error: MESSAGES[codeOf(error) ?? ""] ?? GENERIC };
    }
    return { data: data as T };
  } catch {
    return { error: UNREACHABLE };
  }
}

export async function logIn(email: string, password: string): Promise<Result<{ token: string }>> {
  const result = await call(() =>
    apiClient().POST("/auth/login", {
      // OAuth2 password flow: a form, not JSON, and the email goes in `username`.
      // `scope` is part of the standard form; this API doesn't use scopes.
      body: { username: email, password, scope: "" },
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    }),
  );
  return "data" in result ? { token: result.data.access_token } : result;
}

type NewUser = { email: string; password: string; fullName: string };

export async function registerUser({
  email,
  password,
  fullName,
}: NewUser): Promise<Result<object>> {
  const result = await call(() =>
    apiClient().POST("/auth/register", {
      // An empty optional field is left out, not sent as "".
      body: { email, password, ...(fullName && { full_name: fullName }) },
    }),
  );
  return "data" in result ? {} : result;
}
