/**
 * "Thu 10 Dec, 15:00" (the wireframe's format) in the given IANA time zone, or
 * "Thu 10 Dec 2026, 15:00" with the year.
 *
 * Call it from Server Components only. A Client Component also renders on the server
 * first: a container in UTC and a browser in Buenos Aires would format the same instant
 * differently, and React would find HTML that doesn't match while hydrating. A Server
 * Component is never hydrated: its text is formatted once, on the server.
 */
export function formatDateTime(
  iso: string,
  timeZone: string,
  { withYear = false }: { withYear?: boolean } = {},
): string {
  // en-GB: day before month ("10 Dec") and a 24-hour clock. Built from the parts because
  // Intl's own punctuation changes with the fields ("Thu, 10 Dec 2026" once there's a year).
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value;
  const date = `${part("weekday")} ${part("day")} ${part("month")}`;
  return `${withYear ? `${date} ${part("year")}` : date}, ${part("hour")}:${part("minute")}`;
}

/** The zone dates are shown in: the User's, set once in the environment (TIME_ZONE). */
export function displayTimeZone(): string {
  return process.env.TIME_ZONE || "UTC";
}
