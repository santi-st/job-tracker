import { Router } from 'express';
import { createNotifyController } from '../controllers/notify.controller.ts';
import { requireInternalToken } from '../middlewares/requireInternalToken.ts';
import { validateBody } from '../middlewares/validateBody.ts';
import { eventSchema } from '../schemas/event.schema.ts';
import type { NotificationService } from '../services/notification.service.ts';

interface NotifyRouterDeps {
  service: NotificationService;
  internalToken: string;
}

// A Router is a "mini app" with its own routes, later mounted on the main
// app (similar to a FastAPI APIRouter or a Django urls.py).
// Middlewares run in the order they are listed: auth → validation → controller.
export function createNotifyRouter({ service, internalToken }: NotifyRouterDeps): Router {
  const router = Router();
  router.post(
    '/notify',
    requireInternalToken(internalToken),
    validateBody(eventSchema),
    createNotifyController(service),
  );
  return router;
}
