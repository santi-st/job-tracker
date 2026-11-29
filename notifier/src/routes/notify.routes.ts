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

// Un Router es un "mini app" con sus propias rutas, que después se monta en la
// app principal (parecido a un APIRouter de FastAPI o un urls.py de Django).
// Los middlewares se ejecutan en el orden en que se listan: auth → validación → controller.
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
