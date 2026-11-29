// Punto de entrada: lee la config, arma las dependencias y levanta el servidor.
// Toda la lógica vive en app.ts y las capas de abajo; acá solo se cablea.
import { createApp } from './app.ts';
import { loadConfig } from './config/env.ts';
import { createLogger } from './config/logger.ts';
import { createNotificationService } from './services/notification.service.ts';

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL);
const notificationService = createNotificationService({ logger });
const app = createApp({ internalToken: config.INTERNAL_TOKEN, logger, notificationService });

// listen() no bloquea: registra el socket en el event loop y retorna enseguida.
// El proceso sigue vivo porque el event loop tiene un servidor escuchando.
const server = app.listen(config.PORT, () => {
  logger.info({ port: config.PORT }, 'notifier listening');
});

// `docker compose stop` manda SIGTERM. Cerramos el servidor ordenadamente: deja
// de aceptar conexiones nuevas, termina las que están en curso y recién ahí sale.
function shutdown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'shutting down');
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
