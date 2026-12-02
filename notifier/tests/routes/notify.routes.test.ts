import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.ts';
import { createLogger, type Logger } from '../../src/config/logger.ts';
import type { NotificationService } from '../../src/services/notification.service.ts';
import { makeEvent, makeReminderEvent, makeStatusChangedEvent } from '../fixtures.ts';

const TOKEN = 'internal-token-for-tests';

function makeApp(notify: NotificationService['notify'] = vi.fn().mockResolvedValue({ id: 'n-1' })) {
  // supertest takes the Express app and sends it in-memory requests, without
  // opening a port: it's the equivalent of FastAPI's TestClient.
  const app = createApp({
    internalToken: TOKEN,
    logger: createLogger('silent'),
    notificationService: { notify },
  });
  return { app, notify };
}

describe('POST /notify', () => {
  it('accepts a valid event and returns 202', async () => {
    const { app } = makeApp();

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(makeEvent());

    expect(response.status).toBe(202);
    expect(response.body).toEqual({ notification_id: 'n-1', status: 'accepted' });
  });

  it('passes the validated event to the service', async () => {
    const { app, notify } = makeApp();

    await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(makeEvent());

    expect(notify).toHaveBeenCalledWith(makeEvent());
  });

  it('rejects requests without internal token', async () => {
    const { app, notify } = makeApp();

    const response = await request(app).post('/notify').send(makeEvent());

    expect(response.status).toBe(401);
    expect(notify).not.toHaveBeenCalled();
  });

  it('rejects requests with a wrong internal token', async () => {
    const { app } = makeApp();

    const response = await request(app).post('/notify').set('X-Internal-Token', 'wrong').send(makeEvent());

    expect(response.status).toBe(401);
  });

  it('rejects an event that does not match the contract', async () => {
    const { app, notify } = makeApp();
    const invalid = { ...makeEvent(), recipient: { email: 'not-an-email' } };

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(invalid);

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('invalid_body');
    expect(notify).not.toHaveBeenCalled();
  });

  it('accepts a status_changed event and passes it to the service', async () => {
    const { app, notify } = makeApp();
    const event = makeStatusChangedEvent();

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(event);

    expect(response.status).toBe(202);
    expect(notify).toHaveBeenCalledWith(event);
  });

  it.each(['from_status', 'to_status'])('rejects an unknown %s', async (field) => {
    const { app, notify } = makeApp();
    const event = makeStatusChangedEvent();
    const invalid = { ...event, data: { ...event.data, [field]: 'ghosted' } };

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(invalid);

    expect(response.status).toBe(400);
    expect(notify).not.toHaveBeenCalled();
  });

  it('accepts an interview.reminder event and passes it to the service', async () => {
    const { app, notify } = makeApp();
    const event = makeReminderEvent();

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(event);

    expect(response.status).toBe(202);
    expect(notify).toHaveBeenCalledWith(event);
  });

  it('rejects a reminder whose date has no time zone', async () => {
    // Without an offset, nobody can tell which instant it is.
    const { app, notify } = makeApp();
    const event = makeReminderEvent();
    const invalid = { ...event, data: { ...event.data, scheduled_at: '2026-12-03T18:00:00' } };

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(invalid);

    expect(response.status).toBe(400);
    expect(notify).not.toHaveBeenCalled();
  });

  it('rejects an event of an unknown type', async () => {
    const { app } = makeApp();
    const invalid = { ...makeEvent(), type: 'application.unknown' };

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(invalid);

    expect(response.status).toBe(400);
  });

  it('rejects malformed JSON with 400', async () => {
    const { app } = makeApp();

    const response = await request(app)
      .post('/notify')
      .set('X-Internal-Token', TOKEN)
      .set('Content-Type', 'application/json')
      .send('{"not json');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'malformed_body' });
  });

  it('rejects a body over the size limit with 413', async () => {
    const { app, notify } = makeApp();
    const huge = { ...makeEvent(), padding: 'x'.repeat(101 * 1024) };

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(huge);

    expect(response.status).toBe(413);
    expect(response.body).toEqual({ error: 'payload_too_large' });
    expect(notify).not.toHaveBeenCalled();
  });

  it('rejects a charset it cannot decode with 415', async () => {
    const { app } = makeApp();

    const response = await request(app)
      .post('/notify')
      .set('X-Internal-Token', TOKEN)
      .set('Content-Type', 'application/json; charset=klingon')
      .send(JSON.stringify(makeEvent()));

    expect(response.status).toBe(415);
    expect(response.body).toEqual({ error: 'unsupported_media_type' });
  });

  it('returns 500 when the service fails', async () => {
    const { app } = makeApp(vi.fn().mockRejectedValue(new Error('boom')));

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(makeEvent());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'internal_error' });
  });
});

describe('request logging', () => {
  it('logs every request with its final status', async () => {
    const logger = { info: vi.fn(), error: vi.fn() } as unknown as Logger;
    const app = createApp({ internalToken: TOKEN, logger, notificationService: { notify: vi.fn() } });

    await request(app).post('/notify').send(makeEvent());

    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'POST', path: '/notify', status: 401 }),
      'request',
    );
  });
});

describe('other routes', () => {
  it('GET /health returns ok', async () => {
    const response = await request(makeApp().app).get('/health');

    expect(response.body).toEqual({ status: 'ok' });
  });

  it('unknown routes return 404', async () => {
    const response = await request(makeApp().app).get('/nope');

    expect(response.status).toBe(404);
  });
});
