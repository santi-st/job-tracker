import type { NotificationEvent } from '../src/schemas/event.schema.ts';

// Extract picks ONE member of the union by its `type`. Without it, Partial<union> would
// allow mixing the `type` of one Event with the `data` of another.
type CreatedEvent = Extract<NotificationEvent, { type: 'application.created' }>;
type StatusChangedEvent = Extract<NotificationEvent, { type: 'application.status_changed' }>;
type ReminderEvent = Extract<NotificationEvent, { type: 'interview.reminder' }>;

export function makeEvent(overrides: Partial<CreatedEvent> = {}): CreatedEvent {
  return {
    event_id: '6f1c2a8e-6c1b-4f7e-9a51-2a7d6b0c9e11',
    type: 'application.created',
    occurred_at: '2026-11-29T15:00:00.000000Z',
    recipient: { email: 'ana@example.com' },
    data: { application_id: 1, company: 'Acme', position: 'Backend Engineer' },
    ...overrides,
  };
}

export function makeStatusChangedEvent(): StatusChangedEvent {
  return {
    event_id: '0b7d5c3e-2f4a-4d0e-8a6b-5f1e9c8d7a42',
    type: 'application.status_changed',
    occurred_at: '2026-11-29T15:00:00.000000Z',
    recipient: { email: 'ana@example.com' },
    data: {
      application_id: 1,
      company: 'Acme',
      position: 'Backend Engineer',
      from_status: 'interviewing',
      to_status: 'offer',
    },
  };
}

// 18:00 UTC is 15:00 in Buenos Aires (UTC-3, no daylight saving time).
export function makeReminderEvent(): ReminderEvent {
  return {
    event_id: '9d2e4b6a-1c3f-5a7e-8b0d-4f6a2c8e1b39',
    type: 'interview.reminder',
    occurred_at: '2026-12-02T18:00:00.000000Z',
    recipient: { email: 'ana@example.com' },
    data: {
      application_id: 1,
      interview_id: 7,
      company: 'Acme',
      position: 'Backend Engineer',
      scheduled_at: '2026-12-03T18:00:00Z',
    },
  };
}
