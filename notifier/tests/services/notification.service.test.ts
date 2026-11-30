import { describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../src/config/logger.ts';
import { createNotificationService, renderMessage } from '../../src/services/notification.service.ts';
import { makeEvent, makeStatusChangedEvent } from '../fixtures.ts';

function makeService() {
  // Logger mock: we only care about `info`, the rest of the Logger isn't used.
  const logger = { info: vi.fn() } as unknown as Logger;
  const service = createNotificationService({
    logger,
    now: () => new Date('2026-11-29T15:00:00Z'),
    newId: () => 'notification-1',
  });
  return { service, logger };
}

describe('renderMessage', () => {
  it('mentions company and position for application.created', () => {
    const message = renderMessage(makeEvent());

    expect(message.subject).toBe('New job application: Acme');
    expect(message.body).toContain('Backend Engineer at Acme');
  });

  it('mentions both statuses for application.status_changed', () => {
    const message = renderMessage(makeStatusChangedEvent());

    expect(message.subject).toBe('Job application updated: Acme');
    expect(message.body).toBe('Backend Engineer at Acme went from interviewing to offer.');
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
