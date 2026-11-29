import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { Logger } from '../config/logger.ts';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'not_found' });
};

interface HttpError {
  status: number;
  expose?: boolean;
}

// Los errores de los middlewares de Express (por ejemplo, JSON mal formado en
// express.json()) traen `status`: son culpa del cliente, no del servidor.
function isClientError(err: unknown): err is HttpError {
  const status = (err as Partial<HttpError> | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}

// Express reconoce un error handler porque tiene 4 parámetros (err, req, res, next).
// Le llega cualquier error lanzado en un handler. En Express 5 eso incluye las
// promesas rechazadas de handlers `async`: no hace falta envolverlos en try/catch.
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    if (isClientError(err)) {
      res.status(err.status).json({ error: 'bad_request' });
      return;
    }
    logger.error({ err }, 'unhandled error');
    res.status(500).json({ error: 'internal_error' });
  };
}
