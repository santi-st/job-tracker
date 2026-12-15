import { Temporal } from "temporal-polyfill";

// Between what a form shows (a date and a time on somebody's clock) and what the API
// stores (an exact instant). A form has no time zone, so "15:00" alone isn't an instant.
// Temporal has a type for each of the two, and going from one to the other takes a zone.
// JavaScript's Date can't do it: it only knows UTC and the zone of the machine it runs on.
// The polyfill can go once the container runs Node 26, which has Temporal built in.

type LocalFields = { date: string; time: string };

/** The date and time on the zone's clocks, as <input type="date"> and "time" take them. */
export function toLocalFields(iso: string, timeZone: string): LocalFields {
  const local = Temporal.Instant.from(iso).toZonedDateTimeISO(timeZone);
  return {
    date: local.toPlainDate().toString(),
    time: local.toPlainTime().toString({ smallestUnit: "minute" }),
  };
}

/**
 * The instant when the zone's clocks show that date and time, as an ISO string in UTC. Null
 * when it isn't a date and a time.
 */
export function toInstant(date: string, time: string, timeZone: string): string | null {
  const local = readLocal(date, time);
  return local && local.toZonedDateTime(timeZone).toInstant().toString();
}

function readLocal(date: string, time: string): Temporal.PlainDateTime | null {
  try {
    return Temporal.PlainDateTime.from(`${date}T${time}`);
  } catch {
    return null;
  }
}

/** "Buenos Aires (GMT-3)", for an IANA name like America/Argentina/Buenos_Aires. */
export function timeZoneLabel(timeZone: string, now: Date): string {
  const city = timeZone.split("/").at(-1)?.replaceAll("_", " ") ?? timeZone;
  const offset = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "shortOffset" })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName")?.value;
  return city === "UTC" ? city : `${city} (${offset})`;
}
