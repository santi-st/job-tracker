// Importing this from a Client Component is a build error: the session never leaves the server.
import "server-only";

import { cookies } from "next/headers";

import { tokenExpiry } from "./token";

export const SESSION_COOKIE = "session";

/**
 * Saves the API's JWT in a cookie that browser JavaScript can't read (`httpOnly`), so an
 * XSS can't steal it. The browser sends it back on every request to this app, and the
 * Next.js server forwards it to the API.
 *
 * Only call it from a Server Action or a Route Handler: those are the only places where
 * Next.js can still change the response's cookies.
 */
export async function startSession(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    // Sent on normal navigations to this site, not on cross-site POSTs (CSRF).
    sameSite: "lax",
    // localhost runs on plain HTTP; production must not.
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: tokenExpiry(token),
  });
}

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
