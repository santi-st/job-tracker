import type { NotificationEvent } from '../src/schemas/event.schema.ts';

export function makeEvent(overrides: Partial<NotificationEvent> = {}): NotificationEvent {
  return {
    event_id: '6f1c2a8e-6c1b-4f7e-9a51-2a7d6b0c9e11',
    type: 'application.created',
    occurred_at: '2026-11-29T15:00:00.000000Z',
    recipient: { email: 'ana@example.com' },
    data: { application_id: 1, company: 'Acme', position: 'Backend Engineer' },
    ...overrides,
  };
}
