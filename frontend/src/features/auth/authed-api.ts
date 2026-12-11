import "server-only";

import { redirect } from "next/navigation";

import { apiClient } from "@/lib/api/client";

import { readSessionToken } from "./session";

/**
 * An API client that acts as the signed-in User. Without a session there's nothing to
 * ask the API for, so the visitor goes to sign in.
 */
export async function authedApi() {
  const token = await readSessionToken();
  if (!token) {
    redirect("/sign-in");
  }
  return apiClient(token);
}

/**
 * What to do when the API answered without data. A 401 means the token expired or was
 * tampered with: sign in again. Anything else is a real failure, for the nearest
 * error.tsx; it must NOT sign the User out.
 *
 * The stale cookie stays until the next sign in replaces it: a page can't delete
 * cookies, only a Server Action or a Route Handler can.
 */
export function failedResponse(response: Response, path: string): never {
  if (response.status === 401) {
    redirect("/sign-in");
  }
  throw new Error(`The API answered ${response.status} to ${path}`);
}
