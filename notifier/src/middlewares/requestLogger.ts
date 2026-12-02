import type { RequestHandler } from 'express';
import type { Logger } from '../config/logger.ts';

// Logs one line per request: method, path, status and how long it took.
//
// The catch: when this middleware runs, the handler hasn't run yet, so the status and
// the duration don't exist. It can't wait for them either: `next()` returns right away,
// long before an async handler finishes. So instead of waiting, it subscribes to an
// EVENT. `res` is an EventEmitter (like most of Node's I/O objects), and it emits
// 'finish' once the whole response has been handed to the network. The callback runs
// then, later, from the event loop.
//
// `now` is injectable so tests don't depend on the real time. performance.now() is a
// monotonic clock in milliseconds: unlike Date.now(), it never jumps if the system clock
// is adjusted.
export function requestLogger(logger: Logger, now: () => number = () => performance.now()): RequestHandler {
  return (req, res, next) => {
    const start = now();
    // `once`, not `on`: the listener removes itself after the first 'finish'.
    res.once('finish', () => {
      logger.info(
        {
          method: req.method,
          // originalUrl: the full path with its query string. `req.url` loses the part
          // of the path a Router was mounted on.
          path: req.originalUrl,
          status: res.statusCode,
          durationMs: Math.round((now() - start) * 10) / 10,
        },
        'request',
      );
    });
    next();
  };
}
