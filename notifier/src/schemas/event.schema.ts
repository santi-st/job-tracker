import { z } from 'zod';

// Contract of the Events the API sends (POST /notify).
// Mirror of api/app/schemas/events.py: if one changes, the other must change too.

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

// Union discriminated by `type`: zod picks which schema to apply by looking at that field,
// and TypeScript can narrow with a `switch (event.type)`.
export const eventSchema = z.discriminatedUnion('type', [applicationCreatedEventSchema]);

export type NotificationEvent = z.infer<typeof eventSchema>;
