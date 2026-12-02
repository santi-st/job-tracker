import type { RequestHandler } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validated } from '../../src/middlewares/validateBody.ts';

const nameSchema = z.object({ name: z.string().min(1) });

// The handler sees `req.body` already typed by the schema: no cast.
const greet: RequestHandler<ParamsDictionary, { greeting: string }, { name: string }> = (req, res) => {
  res.json({ greeting: `hello ${req.body.name}` });
};

function makeApp() {
  const app = express();
  app.use(express.json());
  app.post('/greet', ...validated(nameSchema, greet));
  return app;
}

describe('validated', () => {
  it('passes the parsed body to the handler', async () => {
    const response = await request(makeApp()).post('/greet').send({ name: 'Ana', extra: true });

    expect(response.body).toEqual({ greeting: 'hello Ana' });
  });

  it('answers 400 with the issues and never calls the handler', async () => {
    const response = await request(makeApp()).post('/greet').send({ name: '' });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('invalid_body');
    expect(response.body.issues[0].path).toEqual(['name']);
  });

  it('rejects, at compile time, a handler that expects another body', () => {
    // Checked by `npm run typecheck`, not at runtime: if the schema and the handler
    // stopped being linked, the call below would compile, and tsc would then fail on the
    // expect-error directive that has nothing left to expect.
    // (No comment line may START with that directive: TypeScript would obey it.)
    const wrong: RequestHandler<ParamsDictionary, unknown, { age: number }> = (_req, res) => {
      res.end();
    };
    // @ts-expect-error: the schema produces { name: string }, not { age: number }.
    expect(validated(nameSchema, wrong)).toHaveLength(2);
  });
});
