// The API is only called from the Next.js server: API_URL and the token stay there.
import "server-only";

import createClient from "openapi-fetch";

import type { paths } from "./schema";

/**
 * A typed client for the API: paths, bodies and responses come from `schema.d.ts`,
 * generated from the API's OpenAPI document (`npm run gen:api`). A path or field that
 * doesn't exist in the API is a type error here, not a 404 at runtime.
 */
export function apiClient(token?: string) {
  return createClient<paths>({
    baseUrl: process.env.API_URL,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
}
