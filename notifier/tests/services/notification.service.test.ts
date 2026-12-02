import { describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../src/config/logger.ts';
import { createNotificationService, renderMessage } from '../../src/services/notification.service.ts';
import { makeEvent, makeReminderEvent, makeStatusChangedEvent } from '../fixtures.ts';

const TIME_ZONE = 'America/Argentina/Buenos_Aires';

function makeService() {
  // Logger mock: we only care about `info`, the rest of the Logger isn't used.
  const logger = { info: vi.fn() } as unknown as Logger;
  // A new id on each call, like randomUUID: tells two Notifications apart.
  let count = 0;
  const service = createNotificationService({
    logger,
    timeZone: TIME_ZONE,
    now: () => new Date('2026-11-29T15:00:00Z'),
    newId: () => `notification-${++count}`,
  });
  return { service, logger };
}

describe('renderMessage', () => {
  it('mentions company and position for application.created', () => {
    const message = renderMessage(makeEvent(), TIME_ZONE);

    expect(message.subject).toBe('New job application: Acme');
    expect(message.body).toContain('Backend Engineer at Acme');
  });

  it('mentions both statuses for application.status_changed', () => {
    const message = renderMessage(makeStatusChangedEvent(), TIME_ZONE);

    expect(message.subject).toBe('Job application updated: Acme');
    expect(message.body).toBe('Backend Engineer at Acme went from interviewing to offer.');
  });

  it('mentions company and position for interview.reminder', () => {
    const message = renderMessage(makeReminderEvent(), TIME_ZONE);

    expect(message.subject).toBe('Upcoming interview: Acme');
    expect(message.body).toContain('Backend Engineer at Acme');
  });

  it('shows the interview time in the configured time zone', () => {
    // The Event carries 18:00 UTC; the User reads it in their own clock.
    expect(renderMessage(makeReminderEvent(), TIME_ZONE).body).toContain('Dec 3, 2026, 15:00');
    expect(renderMessage(makeReminderEvent(), 'Europe/Madrid').body).toContain('Dec 3, 2026, 19:00');
  });
});

describe('notificationService.notify', () => {
  it('addresses the notification to the event recipient', async () => {
    const { service } = makeService();

    const notification = await service.notify(makeEvent());

    expect(notification.recipient).toBe('ana@example.com');
  });

  it('links the notification to the originating event', async () => {
    const { service } = makeService();

    const notification = await service.notify(makeEvent());

    expect(notification.eventId).toBe('6f1c2a8e-6c1b-4f7e-9a51-2a7d6b0c9e11');
  });

  it('stamps the notification with id and send time', async () => {
    const { service } = makeService();

    const notification = await service.notify(makeEvent());

    expect(notification).toMatchObject({ id: 'notification-1', sentAt: '2026-11-29T15:00:00.000Z' });
  });

  it('logs the sent notification', async () => {
    const { service, logger } = makeService();

    const notification = await service.notify(makeEvent());

    expect(logger.info).toHaveBeenCalledWith({ notification }, 'notification sent');
  });
});

describe('notificationService with its real clock and ids', () => {
  // What index.ts uses: no `now` or `newId` injected.
  it('stamps the current time and a random UUID', async () => {
    const logger = { info: vi.fn() } as unknown as Logger;
    const service = createNotificationService({ logger, timeZone: TIME_ZONE });
    const before = Date.now();

    const notification = await service.notify(makeEvent());

    expect(Date.parse(notification.sentAt)).toBeGreaterThanOrEqual(before);
    expect(notification.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe('notificationService.notify with a repeated event', () => {
  it('returns the notification already sent for that event', async () => {
    const { service } = makeService();
    const first = await service.notify(makeReminderEvent());

    const second = await service.notify(makeReminderEvent());

    expect(second).toBe(first);
  });

  it('does not send it again', async () => {
    const { service, logger } = makeService();
    await service.notify(makeReminderEvent());

    await service.notify(makeReminderEvent());

    expect(logger.info).toHaveBeenCalledTimes(2);
    expect(logger.info).toHaveBeenLastCalledWith(
      { eventId: makeReminderEvent().event_id },
      'duplicate event ignored',
    );
  });

  it('still sends events with a different id', async () => {
    const { service } = makeService();
    const first = await service.notify(makeEvent());

    const second = await service.notify(makeStatusChangedEvent());

    expect(second.id).not.toBe(first.id);
  });
});
