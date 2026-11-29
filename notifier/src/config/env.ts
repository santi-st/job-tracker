import { z } from 'zod';

// `process.env` es un objeto con TODOS los valores como string (o undefined).
// Validarlo al arrancar con zod da dos cosas: fallar rápido si falta algo, y un
// objeto tipado (PORT como number) en vez de strings sueltos por todo el código.
const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  INTERNAL_TOKEN: z.string().min(16),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

// z.infer deriva el tipo de TypeScript del schema: una sola fuente de verdad.
export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid environment configuration: ${result.error.message}`);
  }
  return result.data;
}
