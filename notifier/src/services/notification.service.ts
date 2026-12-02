import { randomUUID } from 'node:crypto';
import type { Logger } from '../config/logger.ts';
import type { NotificationEvent } from '../schemas/event.schema.ts';

export interface Notification {
  id: string;
  eventId: string;
  recipient: string;
  subject: string;
  body: string;
  sentAt: string;
}

interface Message {
  subject: string;
  body: string;
}

// "Dec 3, 2026, 15:00" in the given time zone. Intl is built into Node: no date library.
// h23: 24-hour clock, the one Argentina uses.
function formatDateTime(isoDate: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
    hourCycle: 'h23',
  }).format(new Date(isoDate));
}

// What to tell the User depending on the Event type. With a `switch` over the
// discriminated union, TypeScript knows the shape of `event.data` in each `case`, and
// complains if a new Event type is added and not handled here.
export function renderMessage(event: NotificationEvent, timeZone: string): Message {
  switch (event.type) {
    case 'application.created':
      return {
        subject: `New job application: ${event.data.company}`,
        body: `You applied for ${event.data.position} at ${event.data.company}.`,
      };
    case 'application.status_changed':
      return {
        subject: `Job application updated: ${event.data.company}`,
        body: `${event.data.position} at ${event.data.company} went from ${event.data.from_status} to ${event.data.to_status}.`,
      };
    case 'interview.reminder':
      return {
        subject: `Upcoming interview: ${event.data.company}`,
        body: `Your interview for ${event.data.position} at ${event.data.company} is on ${formatDateTime(event.data.scheduled_at, timeZone)}.`,
      };
  }
}

export interface NotificationServiceDeps {
  logger: Logger;
  // IANA time zone the User reads dates in (TIME_ZONE env var).
  timeZone: string;
  // Injectable clock and id generator: tests don't depend on the real time.
  now?: () => Date;
  newId?: () => string;
}

// Instead of a class, a "factory function" that closes over its dependencies
// (a closure). It's the most common pattern in Node for dependency injection.
export function createNotificationService({
  logger,
  timeZone,
  now = () => new Date(),
  newId = randomUUID,
}: NotificationServiceDeps) {
  // The Notifications already sent, by event_id. The API may send the same Event twice
  // (a reminder is sent first and marked afterwards), and this is what drops the repeat.
  // It lives in this closure, that is, in the process memory: one Map for the whole
  // service, shared by every request. Two limits, accepted for now:
  //  - a restart empties it, so a repeat that arrives after one is sent again;
  //  - it never shrinks. One entry per Event, a few hundred bytes each: years of use
  //    for a single person's job search.
  const sent = new Map<string, Notification>();

  return {
    // `async` even though it awaits nothing today: the real "sending" (email, push) will be
    // I/O, so the signature is already the right one. Callers always `await` it.
    async notify(event: NotificationEvent): Promise<Notification> {
      const previous = sent.get(event.event_id);
      if (previous) {
        logger.info({ eventId: event.event_id }, 'duplicate event ignored');
        return previous;
      }
      const notification: Notification = {
        id: newId(),
        eventId: event.event_id,
        recipient: event.recipient.email,
        ...renderMessage(event, timeZone),
        sentAt: now().toISOString(),
      };
      // Recorded BEFORE anything else can run. Node runs this function without
      // interruption until its first `await`; there's none here, so two requests with the
      // same event_id can't both get past the check above. With a real (awaited) send,
      // this line would have to stay before that `await`.
      sent.set(event.event_id, notification);
      // For now "sending" means logging (stage 1).
      logger.info({ notification }, 'notification sent');
      return notification;
    },
  };
}

export type NotificationService = ReturnType<typeof createNotificationService>;
