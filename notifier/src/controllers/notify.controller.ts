import type { RequestHandler } from 'express';
import type { NotificationEvent } from '../schemas/event.schema.ts';
import type { NotificationService } from '../services/notification.service.ts';

// `req` es el request entrante (headers, body, params) y `res` el objeto con el
// que se arma la respuesta. A diferencia de Django, el handler no "devuelve" la
// respuesta: la escribe llamando a res.status().json().
export function createNotifyController(service: NotificationService): RequestHandler {
  // async: `service.notify` devuelve una Promise. Con `await`, esta función se
  // suspende y libera el event loop para atender otros requests mientras tanto.
  return async (req, res) => {
    // El middleware validateBody ya garantizó que el body cumple el schema.
    const notification = await service.notify(req.body as NotificationEvent);
    // 202 Accepted: la Notificación se aceptó; no promete que ya llegó.
    res.status(202).json({ notification_id: notification.id, status: 'accepted' });
  };
}
