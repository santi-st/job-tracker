import { z } from 'zod';

// Contract of the Events the API sends (POST /notify).
// Mirror of api/app/schemas/events.py: if one changes, the other must change too.

// Closed set: mirror of ApplicationStatus in api/app/models/job_application.py.
const applicationStatusSchema = z.enum([
  'applied',
  'interviewing',
  'offer',
  'accepted',
  'rejected',
  'withdrawn',
]);

// Envelope shared by every Event (BaseEvent in the API). `.extend()` returns a NEW
// schema with the extra fields: it's zod's version of inheriting from a Pydantic model.
const baseEventSchema = z.object({
  // z.uuid() checks the RFC 9562 version and variant bits: uuid4 and uuid5 both pass.
  event_id: z.uuid(),
  occurred_at: z.iso.datetime({ offset: true }),
  recipient: z.object({ email: z.email() }),
});

const applicationCreatedEventSchema = baseEventSchema.extend({
  type: z.literal('application.created'),
  data: z.object({
    application_id: z.number().int().positive(),
    company: z.string().min(1),
    position: z.string().min(1),
  }),
});

const applicationStatusChangedEventSchema = baseEventSchema.extend({
  type: z.literal('application.status_changed'),
  data: z.object({
    application_id: z.number().int().positive(),
    company: z.string().min(1),
    position: z.string().min(1),
    from_status: applicationStatusSchema,
    to_status: applicationStatusSchema,
  }),
});

// Sent by the API's worker shortly before the Interview. `scheduled_at` must carry its
// offset: without it the instant is ambiguous (Pydantic sends UTC as `...Z`).
const interviewReminderEventSchema = baseEventSchema.extend({
  type: z.literal('interview.reminder'),
  data: z.object({
    application_id: z.number().int().positive(),
    interview_id: z.number().int().positive(),
    company: z.string().min(1),
    position: z.string().min(1),
    scheduled_at: z.iso.datetime({ offset: true }),
  }),
});

// Union discriminated by `type`: zod picks which schema to apply by looking at that field,
// and TypeScript can narrow with a `switch (event.type)`.
export const eventSchema = z.discriminatedUnion('type', [
  applicationCreatedEventSchema,
  applicationStatusChangedEventSchema,
  interviewReminderEventSchema,
]);

export type NotificationEvent = z.infer<typeof eventSchema>;
