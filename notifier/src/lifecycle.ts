// How the process ends: on a signal (clean) or on an error nobody handled (fatal).
// Kept out of index.ts so it can be tested without starting a real server.
import type { Logger } from './config/logger.ts';

// What shutdown needs from the HTTP server. Node's http.Server fits it.
export interface Closable {
  close(callback: (err?: Error) => void): unknown;
}

interface ShutdownDeps {
  server: Closable;
  logger: Logger;
  exit: (code: number) => void;
  // Docker waits 10 s after SIGTERM before killing the process; stay under it.
  timeoutMs: number;
}

export function createShutdown({ server, logger, exit, timeoutMs }: ShutdownDeps) {
  let shuttingDown = false;

  return (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'shutting down');

    // close() stops accepting connections and calls back once the ones in flight finish.
    // There's no process.exit(0) in the callback, on purpose: Node exits by itself once
    // the event loop has nothing left to wait for. A listening server is what kept it
    // alive; once it's closed, the process ends with code 0.
    server.close(() => logger.info('stopped'));

    // A request that never ends would keep close() waiting forever. The deadline forces
    // the exit. unref(): this timer alone doesn't keep the event loop alive, so a clean
    // close isn't held up waiting for it to fire.
    setTimeout(() => {
      logger.error({ timeoutMs }, 'shutdown timed out, forcing exit');
      exit(1);
    }, timeoutMs).unref();
  };
}

// For process.on('uncaughtException'). In Node 15+ a rejected promise that nobody awaits
// or catches also ends up here, with origin 'unhandledRejection': one listener covers
// both. Without a listener Node would crash anyway, but print a plain stack trace to
// stderr instead of a JSON log line.
export function createFatalHandler(logger: Logger, exit: (code: number) => void) {
  return (err: unknown, origin: string): void => {
    logger.fatal({ err, origin }, 'fatal error, exiting');
    // Not a graceful shutdown: after an unexpected error the state of the process is
    // unknown. Exit at once and let Docker start a fresh one (restart policy in compose).
    exit(1);
  };
}
