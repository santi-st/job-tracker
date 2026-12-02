import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../src/config/logger.ts';
import { requestLogger } from '../../src/middlewares/requestLogger.ts';

// A tiny app with only this middleware: the test doesn't depend on the real routes.
function makeApp() {
  const logger = { info: vi.fn() } as unknown as Logger;
  // A clock that moves 12.5 ms between the two readings (start and finish).
  const now = vi.fn().mockReturnValueOnce(1000).mockReturnValueOnce(1012.5);
  const app = express();
  app.use(requestLogger(logger, now));
  app.get('/ok', (_req, res) => {
    res.json({ ok: true });
  });
  app.post('/teapot', (_req, res) => {
    res.status(418).end();
  });
  return { app, logger };
}

describe('requestLogger', () => {
  it('logs method, path, status and duration once the response is sent', async () => {
    const { app, logger } = makeApp();

    await request(app).get('/ok?page=2');

    expect(logger.info).toHaveBeenCalledWith(
      { method: 'GET', path: '/ok?page=2', status: 200, durationMs: 12.5 },
      'request',
    );
  });

  it('logs the status the handler chose, not the one when the request arrived', async () => {
    // When the middleware runs, the status is still the default 200: it has to wait.
    const { app, logger } = makeApp();

    await request(app).post('/teapot');

    expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({ status: 418 }), 'request');
  });

  it('logs requests that no route answered', async () => {
    const { app, logger } = makeApp();

    await request(app).get('/nope');

    expect(logger.info).toHaveBeenCalledWith(expect.objectContaining({ status: 404 }), 'request');
  });

  it('logs each request exactly once', async () => {
    const { app, logger } = makeApp();

    await request(app).get('/ok');

    expect(logger.info).toHaveBeenCalledTimes(1);
  });
});
