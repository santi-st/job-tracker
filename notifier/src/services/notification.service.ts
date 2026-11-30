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

// What to tell the User depending on the Event type. With a `switch` over the
// discriminated union, TypeScript knows the shape of `event.data` in each `case`, and
// complains if a new Event type is added and not handled here.
export function renderMessage(event: NotificationEvent): Message {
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
  }
}

export interface NotificationServiceDeps {
  logger: Logger;
  // Injectable clock and id generator: tests don't depend on the real time.
  now?: () => Date;
  newId?: () => string;
}

// Instead of a class, a "factory function" that closes over its dependencies
// (a closure). It's the most common pattern in Node for dependency injection.
export function createNotificationService({
  logger,
  now = () => new Date(),
  newId = randomUUID,
}: NotificationServiceDeps) {
  return {
    // `async` even though it awaits nothing today: the real "sending" (email, push) will be
    // I/O, so the signature is already the right one. Callers always `await` it.
    async notify(event: NotificationEvent): Promise<Notification> {
      const notification: Notification = {
        id: newId(),
        eventId: event.event_id,
        recipient: event.recipient.email,
        ...renderMessage(event),
        sentAt: now().toISOString(),
      };
      // For now "sending" means logging (stage 1).
      logger.info({ notification }, 'notification sent');
      return notification;
    },
  };
}

export type NotificationService = ReturnType<typeof createNotificationService>;
