import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { Logger } from '../config/logger.ts';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'not_found' });
};

interface HttpError {
  status: number;
  expose?: boolean;
}

// What the client gets for each status that express.json() can produce. The status
// already says what went wrong; the code just makes it readable.
const CLIENT_ERROR_CODES: Record<number, string> = {
  400: 'malformed_body', // not valid JSON
  413: 'payload_too_large', // over the `limit` given to express.json()
  415: 'unsupported_media_type', // a charset or encoding it can't decode
};

// Errors from Express middlewares (for example, malformed JSON in
// express.json()) carry a `status`: they're the client's fault, not the server's.
function isClientError(err: unknown): err is HttpError {
  const status = (err as Partial<HttpError> | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}

// Express recognizes an error handler because it has 4 parameters (err, req, res, next).
// It receives any error thrown in a handler. In Express 5 that includes rejected
// promises from `async` handlers: no need to wrap them in try/catch.
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    if (isClientError(err)) {
      res.status(err.status).json({ error: CLIENT_ERROR_CODES[err.status] ?? 'bad_request' });
      return;
    }
    logger.error({ err }, 'unhandled error');
    res.status(500).json({ error: 'internal_error' });
  };
}
