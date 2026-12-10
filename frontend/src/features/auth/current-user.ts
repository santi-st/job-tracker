import "server-only";

import { cache } from "react";

import { authedApi, failedResponse } from "./authed-api";

/** Only what the interface shows: never the raw API User or the token. */
export type CurrentUser = { email: string; fullName: string | null };

/**
 * The signed-in User, checked by the API on every request (the Data Access Layer pattern:
 * the auth check lives next to the data, not in a layout that may not re-render).
 *
 * `cache` makes several calls during the same request hit the API only once.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const api = await authedApi();
  const { data, response } = await api.GET("/auth/me");
  if (!data) {
    failedResponse(response, "/auth/me");
  }
  return { email: data.email, fullName: data.full_name };
});
