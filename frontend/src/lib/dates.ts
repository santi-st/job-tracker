/**
 * "Thu 10 Dec, 15:00" (the wireframe's format) in the given IANA time zone.
 *
 * Call it from Server Components only. A Client Component also renders on the server
 * first: a container in UTC and a browser in Buenos Aires would format the same instant
 * differently, and React would find HTML that doesn't match while hydrating. A Server
 * Component is never hydrated: its text is formatted once, on the server.
 */
export function formatDateTime(iso: string, timeZone: string): string {
  // en-GB puts the day before the month ("10 Dec") and uses a 24-hour clock.
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));
}

/** The zone dates are shown in: the User's, set once in the environment (TIME_ZONE). */
export function displayTimeZone(): string {
  return process.env.TIME_ZONE || "UTC";
}
