import { randomUUID } from 'node:crypto';
import type { Logger } from '../config/logger.ts';
import type { NotificationEvent } from '../schemas/event.schema.ts';

export interface Notification {
  id: string;
  eventId: string;
  recipient: string;
  subject: string;
  body: string;
  sentAt: string;
}

interface Message {
  subject: string;
  body: string;
}

// Qué decirle al Usuario según el tipo de Evento. Con un `switch` sobre la unión
// discriminada, TypeScript sabe qué forma tiene `event.data` en cada `case`, y
// avisa si se agrega un tipo de Evento nuevo y no se lo maneja acá.
export function renderMessage(event: NotificationEvent): Message {
  switch (event.type) {
    case 'application.created':
      return {
        subject: `Nuevo proceso: ${event.data.company}`,
        body: `Registraste tu postulación a ${event.data.position} en ${event.data.company}.`,
      };
  }
}

export interface NotificationServiceDeps {
  logger: Logger;
  // Reloj y generador de ids inyectables: los tests no dependen de la hora real.
  now?: () => Date;
  newId?: () => string;
}

// En vez de una clase, una "factory function" que cierra sobre sus dependencias
// (closure). Es el patrón más común en Node para inyectar dependencias.
export function createNotificationService({
  logger,
  now = () => new Date(),
  newId = randomUUID,
}: NotificationServiceDeps) {
  return {
    // `async` aunque hoy no espere nada: el "envío" real (mail, push) va a ser
    // I/O, y entonces la firma ya es la correcta. Quien llama siempre hace `await`.
    async notify(event: NotificationEvent): Promise<Notification> {
      const notification: Notification = {
        id: newId(),
        eventId: event.event_id,
        recipient: event.recipient.email,
        ...renderMessage(event),
        sentAt: now().toISOString(),
      };
      // Por ahora "enviar" es loguear (etapa 1).
      logger.info({ notification }, 'notification sent');
      return notification;
    },
  };
}

export type NotificationService = ReturnType<typeof createNotificationService>;
