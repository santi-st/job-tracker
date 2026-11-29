import pino, { type Logger } from 'pino';

export type { Logger };

// pino writes one JSON line per log to stdout. In Docker, stdout IS the log
// (`docker compose logs notifier`); no need to write files.
export function createLogger(level: string): Logger {
  return pino({ level });
}
