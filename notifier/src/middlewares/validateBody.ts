import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

// Generic middleware: validates `req.body` against a zod schema. If it's valid,
// it replaces the body with the parsed result (clean, no extra fields) and continues.
// It's what Pydantic does automatically in FastAPI when you declare the parameter.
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
