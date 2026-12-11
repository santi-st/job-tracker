import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/application-status";

// The parts of the Job Applications URLs that the User can edit by hand.

/**
 * The `?status=` of the list's URL, which anyone can edit by hand. Anything that isn't a
 * single known status means "no filter" instead of an API 422.
 */
export function parseStatusFilter(
  value: string | string[] | undefined,
): ApplicationStatus | undefined {
  return APPLICATION_STATUSES.find((status) => status === value);
}

/**
 * The `[id]` of /applications/[id], also editable by hand. Only checks that it's a whole
 * number: which numbers can exist is the API's rule, and it answers 404 or 422 for the rest.
 */
export function parseApplicationId(value: string): number | undefined {
  return /^\d+$/.test(value) ? Number(value) : undefined;
}
