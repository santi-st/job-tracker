import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

// Middleware genérico: valida `req.body` contra un schema de zod. Si es válido,
// reemplaza el body por el resultado parseado (limpio, sin campos extra) y sigue.
// Es lo que en FastAPI hace Pydantic automáticamente al declarar el parámetro.
export function validateBody(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: 'invalid_body', issues: result.error.issues });
      return;
    }
    req.body = result.data;
    next();
  };
}
