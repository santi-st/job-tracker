import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.ts';
import { createLogger } from '../../src/config/logger.ts';
import type { NotificationService } from '../../src/services/notification.service.ts';
import { makeEvent } from '../fixtures.ts';

const TOKEN = 'internal-token-for-tests';

function makeApp(notify: NotificationService['notify'] = vi.fn().mockResolvedValue({ id: 'n-1' })) {
  // supertest recibe la app de Express y le hace requests en memoria, sin
  // levantar un puerto: es el equivalente al TestClient de FastAPI.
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

  it('rejects malformed JSON with 400', async () => {
    const { app } = makeApp();

    const response = await request(app)
      .post('/notify')
      .set('X-Internal-Token', TOKEN)
      .set('Content-Type', 'application/json')
      .send('{"not json');

    expect(response.status).toBe(400);
  });

  it('returns 500 when the service fails', async () => {
    const { app } = makeApp(vi.fn().mockRejectedValue(new Error('boom')));

    const response = await request(app).post('/notify').set('X-Internal-Token', TOKEN).send(makeEvent());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'internal_error' });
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
