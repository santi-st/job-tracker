import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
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

// The validation middleware and the handler that relies on it, built together:
//   router.post('/notify', ...validated(eventSchema, controller))
//
// Express can't know that one middleware already checked the body, so a handler on its
// own would read `req.body` as `any` and need a cast. Here the compiler links both: T is
// what the schema produces (z.infer), and the handler must accept that body. A handler
// that expects another body is a compile error.
export function validated<T, ResBody>(
  schema: ZodType<T>,
  handler: RequestHandler<ParamsDictionary, ResBody, T>,
): [RequestHandler, RequestHandler] {
  // The one cast left, and it's safe by construction: validateBody runs first and only
  // calls next() with a body that passed `schema`.
  return [validateBody(schema), handler as unknown as RequestHandler];
}
