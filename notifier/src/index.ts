// Entry point: reads the config, builds the dependencies and starts the server.
// All the logic lives in app.ts and the layers below; this file only wires things.
import { createApp } from './app.ts';
import { loadConfig } from './config/env.ts';
import { createLogger } from './config/logger.ts';
import { createFatalHandler, createShutdown } from './lifecycle.ts';
import { createNotificationService } from './services/notification.service.ts';

// Under Docker's 10 s grace period after SIGTERM, so the log says why it stopped.
const SHUTDOWN_TIMEOUT_MS = 8000;

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL);

// As early as possible: from here on, an error nobody handles ends as a JSON log line.
process.on('uncaughtException', createFatalHandler(logger, process.exit));

const notificationService = createNotificationService({ logger, timeZone: config.TIME_ZONE });
const app = createApp({ internalToken: config.INTERNAL_TOKEN, logger, notificationService });

// listen() doesn't block: it registers the socket in the event loop and returns right away.
// The process stays alive because the event loop has a server listening.
const server = app.listen(config.PORT, () => {
  logger.info({ port: config.PORT }, 'notifier listening');
});

// SIGTERM: `docker compose stop`, and nodemon restarting. SIGINT: Ctrl+C.
const shutdown = createShutdown({ server, logger, exit: process.exit, timeoutMs: SHUTDOWN_TIMEOUT_MS });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
