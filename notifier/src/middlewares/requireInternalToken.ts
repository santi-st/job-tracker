import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

// A middleware is a function (req, res, next) that runs BEFORE the handler.
// It can cut the chain short by responding (here: 401), or let it continue by
// calling `next()`. It's the equivalent of a Django middleware, but per route.
export function requireInternalToken(expectedToken: string): RequestHandler {
  const expected = Buffer.from(expectedToken);

  return (req, res, next) => {
    const provided = req.get('X-Internal-Token');
    if (provided === undefined || !tokensMatch(Buffer.from(provided), expected)) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    next();
  };
}

// timingSafeEqual takes the same time regardless of which byte the tokens differ in,
// so the secret can't be guessed by measuring response times.
function tokensMatch(provided: Buffer, expected: Buffer): boolean {
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
