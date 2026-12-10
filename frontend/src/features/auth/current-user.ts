import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { apiClient } from "@/lib/api/client";

import { readSessionToken } from "./session";

/** Only what the interface shows: never the raw API User or the token. */
export type CurrentUser = { email: string; fullName: string | null };

/**
 * The signed-in User, checked by the API on every request (the Data Access Layer pattern:
 * the auth check lives next to the data, not in a layout that may not re-render).
 *
 * `cache` makes several calls during the same request hit the API only once.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const token = await readSessionToken();
  if (!token) {
    redirect("/sign-in");
  }
  const { data, response } = await apiClient(token).GET("/auth/me");
  // Expired or tampered token. The stale cookie stays until the next sign in replaces it:
  // a page can't delete cookies, only a Server Action or a Route Handler can.
  if (response.status === 401) {
    redirect("/sign-in");
  }
  if (!data) {
    throw new Error(`The API answered ${response.status} to /auth/me`);
  }
  return { email: data.email, fullName: data.full_name };
});
