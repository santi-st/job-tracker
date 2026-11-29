import pino, { type Logger } from 'pino';

export type { Logger };

// pino escribe una línea JSON por log en stdout. En Docker, stdout ES el log
// (`docker compose logs notifier`); no hace falta escribir archivos.
export function createLogger(level: string): Logger {
  return pino({ level });
}
