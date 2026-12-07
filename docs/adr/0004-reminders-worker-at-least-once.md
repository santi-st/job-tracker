# Reminders are sent by a polling worker, at least once

> **Changed by [ADR 0005](0005-transactional-outbox.md):** the worker no longer sends Reminders itself. A round marks the due Interviews and queues their Reminders in the outbox, in one commit, and the outbox relay delivers them (still at least once, now with backoff). The polling, the window and the stable `event_id` below are unchanged.

A Reminder isn't triggered by a request, so `BackgroundTasks` doesn't fit (ADR 0001 lists scheduled triggers as a signal for something more). A separate `worker` process, built from the API image, polls the database every `REMINDER_INTERVAL_MINUTES` (15) for `scheduled` Interviews less than `REMINDER_WINDOW_HOURS` (24) away with `notified = false`, and sends each one to the notifier over the same direct HTTP call. The `notified` column is the queue: there's still no broker, and no scheduler holding a timer per Interview, so nothing is lost when a process restarts.

For each Interview it sends first and marks it afterwards, one commit per Interview. The other order (mark, then send) would lose the Reminder if sending failed; this one can send it twice if the worker dies between the two steps. A duplicate is the lesser harm, and it's caught: the `event_id` is a uuid5 of the Interview id and its date in UTC, so every send of one Reminder carries the same id, and the notifier drops ids it has already seen. Rescheduling sets `notified` back to false and changes the date, so the new date gets its own Reminder with a new id.

## Considered options

- **A timer per Interview** (a delayed job in Celery/RQ, `asyncio` sleeps): exact timing, but it needs a broker, and every reschedule or cancellation has to find and cancel the old job. Polling costs one query every 15 minutes and is late by at most one interval.
- **A fixed daily run** (for example at 18:00): an Interview scheduled after the run for the next morning would get no Reminder.
- **A `reminded_for` date instead of a `notified` flag**: it doesn't need resetting when the date changes, but it's harder to read. The reset lives in one place (`InterviewService.update`).
- **Row locks (`FOR UPDATE SKIP LOCKED`)** so several workers can share the work: not needed with one worker, so left out.

## Consequences

- **A single worker is assumed.** Two would pick the same Interviews in the same round and send them twice; only the notifier's dedupe would stop the duplicates. Running more than one worker is the signal to bring back `SKIP LOCKED`.
- **The dedupe lives in the notifier's memory.** A restart empties it, so a repeat that arrives after a restart reaches the User twice. Persisting the sent ids fixes it, when the notifier gets its own storage.
- **Sending and marking aren't atomic.** The proper fix is a transactional outbox: write the Event in the same commit as the change, and let a relay deliver it. It's deferred to stage 5, together with the Events lost in ADR 0001 and ADR 0003, which the same outbox would fix.
- A Reminder arrives up to one interval later than the window opens (24 h before, at most 15 minutes late), and never for an Interview that already started: the window starts at "now".
- The query has no index of its own: it reads the whole `interviews` table, which is cheap for one person's job search. A partial index on `scheduled_at WHERE NOT notified AND status = 'scheduled'` is the fix if that table ever grows.
- A Job Application in a final Status gets no Reminders, even for Interviews still `scheduled`.
- The worker doesn't run migrations: it waits for the API to be healthy, and the API only answers once it has migrated.
