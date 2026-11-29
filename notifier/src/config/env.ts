import { z } from 'zod';

// `process.env` is an object with ALL values as strings (or undefined).
// Validating it at startup with zod gives two things: failing fast if something is
// missing, and a typed object (PORT as a number) instead of loose strings everywhere.
const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  INTERNAL_TOKEN: z.string().min(16),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

// z.infer derives the TypeScript type from the schema: a single source of truth.
export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid environment configuration: ${result.error.message}`);
  }
  return result.data;
}
