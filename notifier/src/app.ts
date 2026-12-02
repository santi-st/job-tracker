import express, { type Express } from 'express';
import type { Logger } from './config/logger.ts';
import { errorHandler, notFound } from './middlewares/errorHandler.ts';
import { requestLogger } from './middlewares/requestLogger.ts';
import { createHealthRouter } from './routes/health.routes.ts';
import { createNotifyRouter } from './routes/notify.routes.ts';
import type { NotificationService } from './services/notification.service.ts';

export interface AppDeps {
  internalToken: string;
  logger: Logger;
  notificationService: NotificationService;
}

// Building the app (createApp) is separate from starting the server (index.ts):
// that way tests use the app with supertest without opening a real port.
export function createApp({ internalToken, logger, notificationService }: AppDeps): Express {
  const app = express();

  // app.use registers global middlewares, in order.
  // The logger goes first, so it also sees the requests that end early (bad JSON, wrong
  // token, 404).
  app.use(requestLogger(logger));
  // express.json() parses the JSON body and puts it in req.body (without it, req.body is
  // undefined).
  app.use(express.json({ limit: '100kb' }));

  app.use(createHealthRouter());
  app.use(createNotifyRouter({ service: notificationService, internalToken }));

  // At the end: if no route responded, 404; if something threw, the error handler.
  app.use(notFound);
  app.use(errorHandler(logger));

  return app;
}
