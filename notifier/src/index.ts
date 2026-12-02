// Entry point: reads the config, builds the dependencies and starts the server.
// All the logic lives in app.ts and the layers below; this file only wires things.
import { createApp } from './app.ts';
import { loadConfig } from './config/env.ts';
import { createLogger } from './config/logger.ts';
import { createNotificationService } from './services/notification.service.ts';

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL);
const notificationService = createNotificationService({ logger, timeZone: config.TIME_ZONE });
const app = createApp({ internalToken: config.INTERNAL_TOKEN, logger, notificationService });

// listen() doesn't block: it registers the socket in the event loop and returns right away.
// The process stays alive because the event loop has a server listening.
const server = app.listen(config.PORT, () => {
  logger.info({ port: config.PORT }, 'notifier listening');
});

// `docker compose stop` sends SIGTERM. We close the server gracefully: it stops
// accepting new connections, finishes the ones in flight and only then exits.
function shutdown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'shutting down');
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
