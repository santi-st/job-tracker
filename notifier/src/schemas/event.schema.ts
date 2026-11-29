import { z } from 'zod';

// Contrato de los Eventos que manda la API (POST /notify).
// Espejo de api/app/schemas/events.py: si cambia uno, hay que cambiar el otro.

const applicationCreatedEventSchema = z.object({
  event_id: z.string().uuid(),
  type: z.literal('application.created'),
  occurred_at: z.string().datetime({ offset: true }),
  recipient: z.object({ email: z.string().email() }),
  data: z.object({
    application_id: z.number().int().positive(),
    company: z.string().min(1),
    position: z.string().min(1),
  }),
});

// Unión discriminada por `type`: zod elige qué schema aplicar mirando ese campo,
// y TypeScript puede hacer narrowing con un `switch (event.type)`.
export const eventSchema = z.discriminatedUnion('type', [applicationCreatedEventSchema]);

export type NotificationEvent = z.infer<typeof eventSchema>;
