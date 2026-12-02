import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { NotificationEvent } from '../schemas/event.schema.ts';
import type { NotificationService } from '../services/notification.service.ts';

export interface NotifyResponse {
  notification_id: string;
  status: 'accepted';
}

// `req` is the incoming request (headers, body, params) and `res` is the object
// used to build the response. Unlike Django, the handler doesn't "return" the
// response: it writes it by calling res.status().json().
//
// RequestHandler<params, response body, request body>: `req.body` is a NotificationEvent
// and `res.json()` only accepts a NotifyResponse. The route builds it with validated(),
// which makes the compiler check that the schema produces exactly this body.
export function createNotifyController(
  service: NotificationService,
): RequestHandler<ParamsDictionary, NotifyResponse, NotificationEvent> {
  // async: `service.notify` returns a Promise. With `await`, this function is
  // suspended and frees the event loop to serve other requests in the meantime.
  return async (req, res) => {
    const notification = await service.notify(req.body);
    // 202 Accepted: the Notification was accepted; it doesn't promise it was delivered.
    res.status(202).json({ notification_id: notification.id, status: 'accepted' });
  };
}
