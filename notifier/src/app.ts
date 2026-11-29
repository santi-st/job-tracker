import express, { type Express } from 'express';
import type { Logger } from './config/logger.ts';
import { errorHandler, notFound } from './middlewares/errorHandler.ts';
import { createHealthRouter } from './routes/health.routes.ts';
import { createNotifyRouter } from './routes/notify.routes.ts';
import type { NotificationService } from './services/notification.service.ts';

export interface AppDeps {
  internalToken: string;
  logger: Logger;
  notificationService: NotificationService;
}

// Armar la app (createApp) está separado de levantar el servidor (index.ts):
// así los tests usan la app con supertest sin abrir un puerto real.
export function createApp({ internalToken, logger, notificationService }: AppDeps): Express {
  const app = express();

  // app.use registra middlewares globales, en orden. express.json() parsea el
  // body JSON y lo deja en req.body (sin esto, req.body es undefined).
  app.use(express.json({ limit: '100kb' }));

  app.use(createHealthRouter());
  app.use(createNotifyRouter({ service: notificationService, internalToken }));

  // Al final: si ninguna ruta respondió, 404; si algo lanzó un error, el error handler.
  app.use(notFound);
  app.use(errorHandler(logger));

  return app;
}
