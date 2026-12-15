/**
 * An id in a URL, which anyone can edit by hand. Only checks that it's a whole number:
 * which numbers can exist is the API's rule, and it answers 404 or 422 for the rest.
 */
export function parseId(value: string): number | undefined {
  return /^\d+$/.test(value) ? Number(value) : undefined;
}
