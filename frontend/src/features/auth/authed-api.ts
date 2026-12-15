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
 * Whether the API said "this doesn't exist for you": a 404 (missing, or another User's)
 * or a 422 on an id it could never store (0, a huge number). Pages show not found for
 * both. One place decides it, so every query of an entity agrees.
 */
export function meansNotFound(response: Response): boolean {
  return response.status === 404 || response.status === 422;
}

/**
 * A 401 means the token expired or was tampered with: sign in again.
 *
 * The stale cookie stays until the next sign in replaces it: a page can't delete
 * cookies, only a Server Action or a Route Handler can.
 */
export function redirectIfSignedOut(response: Response): void {
  if (response.status === 401) {
    redirect("/sign-in");
  }
}

/**
 * What a query does when the API answered without data: sign in again on a 401. Anything
 * else is a real failure, for the nearest error.tsx; it must NOT sign the User out.
 */
export function failedResponse(response: Response, path: string): never {
  redirectIfSignedOut(response);
  throw new Error(`The API answered ${response.status} to ${path}`);
}

/**
 * Sends a write and returns the API's answer, or null if it can't be reached. Unlike a
 * query, a failure doesn't throw: error.tsx would replace the form and lose what the User
 * typed.
 */
export async function sendWrite<Answer extends { response: Response }>(
  request: () => Promise<Answer>,
): Promise<Answer | null> {
  let answer: Answer;
  try {
    answer = await request();
  } catch {
    return null;
  }
  // Outside the try: redirect() works by throwing, and the catch would swallow it.
  redirectIfSignedOut(answer.response);
  return answer;
}
