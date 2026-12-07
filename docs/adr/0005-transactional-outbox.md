# Events go through a transactional outbox, delivered by the worker

Supersedes [ADR 0001](0001-direct-http-api-to-notifier.md) for how Events are delivered, and changes how [ADR 0004](0004-reminders-worker-at-least-once.md) sends Reminders.

Until now an Event left the API in a `BackgroundTasks` after the commit. If the notifier was down, or the process restarted before the task ran, the Event was lost, and the commit and the publish were never atomic (ADR 0001, ADR 0003). Reminders had their own "send, then mark" loop with its own retries.

Now every Event is a row in `outbox_events`, written **in the same transaction** as the change it announces: the service calls `publisher.publish(event)` *before* its commit, and the publisher (`OutboxRepository`) only adds the row to the session. The change and its Event are saved together or rolled back together. Reminders work the same way: one round marks the due Interviews as `notified` and queues their Reminders, in one commit.

A relay in the worker (`OutboxRelayService`, every `OUTBOX_INTERVAL_SECONDS`, 5 by default) reads the pending rows oldest first, sends each one to the notifier and marks it `sent_at`, with one commit per row. It's the same "send, then mark" as before, so delivery is **at least once**: a crash in between sends the Event again, and the notifier drops the repeated `event_id`.

A failed delivery is retried with **exponential backoff**: 10 s, 20 s, 40 s... up to 1 hour between tries (`next_attempt_at`). After `OUTBOX_MAX_ATTEMPTS` (15, about 6 hours of trying) the row stays unsent: a dead letter, kept in the table for someone to look at. A payload that no longer parses (written under an older Event contract) counts as a failed attempt instead of blocking the queue.

The worker now runs two loops in one event loop (`asyncio.gather`): the relay every few seconds and the reminders every 15 minutes. A failing round is logged and doesn't stop the other loop.

## Considered options

- **Keep `BackgroundTasks` and add retries inside the task.** Still in the API's memory: a restart loses the pending Events, and the commit and the publish are still two steps.
- **A broker (Redis, RabbitMQ).** Publishing to it after the commit has the same gap: the broker can be down at that moment, or the process can die between the two. The usual way to publish to a broker reliably is... an outbox. With one consumer, Postgres is the queue already there.
- **`transaction.on_commit`-style hooks** (Django's answer): they avoid announcing a rolled-back change, but the Event still lives in memory until it's sent.
- **The relay in the API process** (a background task started with the app): no new container, but every uvicorn worker would run its own relay, and the API restarts on every code change in development. The worker already exists for this kind of job.
- **A fixed number of retries without backoff:** 10 tries every 5 s give up in under a minute, so a notifier restart would turn its Events into dead letters.

## Consequences

- **Events from requests are no longer lost** when the notifier is down or the API restarts: they wait in the outbox. The User's operation still never fails because of the notifier.
- **Delivery is up to `OUTBOX_INTERVAL_SECONDS` later** than before (it used to leave right after the response).
- **`notified` now means "queued", not "delivered".** A Reminder that ends as a dead letter has its Interview marked anyway. Finding those means looking at the outbox, not at the Interviews.
- **Dead letters have no alert.** They're rows with `sent_at IS NULL` and `attempts >= OUTBOX_MAX_ATTEMPTS`. A query or a metric on them is the first thing to add if delivery starts to matter.
- **The table only grows.** Sent rows are never deleted. A periodic `DELETE ... WHERE sent_at < now() - interval '30 days'` is the fix once it matters.
- **`event_id` isn't unique in the table**, on purpose: a Reminder rescheduled to the same date as before gets the same id again (it's a uuid5 of the Interview and the date). Dropping repeats stays the notifier's job.
- **A single worker is still assumed** (as in ADR 0004). Two relays would read the same pending rows and send them twice. `FOR UPDATE SKIP LOCKED` in `list_pending` is the fix when a second worker is needed.
- **The order is per relay round, not guaranteed overall:** a failed Event waits for its retry while later ones go out. Notifications don't depend on each other, so that's fine here.
- **The notifier's dedupe still lives in memory** (ADR 0004): a repeat that arrives after a notifier restart reaches the User twice.
