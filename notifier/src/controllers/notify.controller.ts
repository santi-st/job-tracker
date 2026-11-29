import type { RequestHandler } from 'express';
import type { NotificationEvent } from '../schemas/event.schema.ts';
import type { NotificationService } from '../services/notification.service.ts';

// `req` is the incoming request (headers, body, params) and `res` is the object
// used to build the response. Unlike Django, the handler doesn't "return" the
// response: it writes it by calling res.status().json().
export function createNotifyController(service: NotificationService): RequestHandler {
  // async: `service.notify` returns a Promise. With `await`, this function is
  // suspended and frees the event loop to serve other requests in the meantime.
  return async (req, res) => {
    // The validateBody middleware already guaranteed the body matches the schema.
    const notification = await service.notify(req.body as NotificationEvent);
    // 202 Accepted: the Notification was accepted; it doesn't promise it was delivered.
    res.status(202).json({ notification_id: notification.id, status: 'accepted' });
  };
}
