# The API notifies the notifier over direct HTTP, without a message queue

> **Superseded by [ADR 0005](0005-transactional-outbox.md).** Events are no longer sent from a `BackgroundTasks`: they are written to an outbox table in the same transaction as the change, and the worker delivers them. Still direct HTTP, still no broker.

The API sends each Event to the notifier with a `POST /notify` inside a FastAPI `BackgroundTasks`, after responding. There's no broker (Redis, RabbitMQ) in between. With a single consumer, low volume and non-critical notifications, a queue would be infrastructure without a problem to solve. Also, leaving it out on purpose is what makes it possible to discuss, with a real case, when one is needed.

## Consequences

- If the notifier is down, the Event is lost: the API logs it and moves on, and the User's operation never fails because of this. That's why every Event carries an `event_id`, for when there are retries and deduplication is needed.
- `BackgroundTasks` runs in the same process as the API: if the container restarts with pending tasks, they're lost.
- The signal to move to a queue is any of these: needing guaranteed delivery or retries, more than one consumer of the same Event, or scheduled triggers (reminders at a future time) that don't depend on a request.
