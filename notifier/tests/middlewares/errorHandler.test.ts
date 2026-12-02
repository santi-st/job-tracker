import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../../src/config/logger.ts';
import { errorHandler } from '../../src/middlewares/errorHandler.ts';

// An app whose only route throws the given error, followed by the real error handler.
function appThrowing(error: unknown) {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler(createLogger('silent')));
  return app;
}

describe('errorHandler', () => {
  it('keeps the status of a client error without a code of its own', async () => {
    const response = await request(appThrowing(Object.assign(new Error('gone'), { status: 410 }))).get('/boom');

    expect(response.status).toBe(410);
    expect(response.body).toEqual({ error: 'bad_request' });
  });

  it('answers 500 to an error without a status, without leaking its message', async () => {
    const response = await request(appThrowing(new Error('secret detail'))).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'internal_error' });
  });
});
