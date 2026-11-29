import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

// Un middleware es una función (req, res, next) que corre ANTES del handler.
// Puede cortar la cadena respondiendo (acá: 401), o dejarla seguir llamando a
// `next()`. Es el equivalente a un middleware de Django, pero por ruta.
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

// timingSafeEqual tarda lo mismo sin importar en qué byte difieren los tokens,
// así no se puede adivinar el secreto midiendo tiempos de respuesta.
function tokensMatch(provided: Buffer, expected: Buffer): boolean {
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}
