import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/application-status";

/**
 * The `?status=` of the list's URL, which anyone can edit by hand. Anything that isn't a
 * single known status means "no filter" instead of an API 422.
 */
export function parseStatusFilter(
  value: string | string[] | undefined,
): ApplicationStatus | undefined {
  return APPLICATION_STATUSES.find((status) => status === value);
}
