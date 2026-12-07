# Services commit explicitly, once per use case

> **Changed by [ADR 0005](0005-transactional-outbox.md):** services now publish *before* committing, because the publisher is an outbox table written in the same transaction. The last consequence below (an Event lost between the commit and the publish) no longer applies.

Repositories only `flush`; each service method that writes calls `commit()` on a `UnitOfWork` port, fulfilled directly by the request's `AsyncSession`. The alternative was an automatic commit in the `get_session` dependency (like Django's `ATOMIC_REQUESTS`). It's less code, but the service wouldn't know when the commit happened, and Events must be published only after it: otherwise the notifier could announce a change that ends up rolled back.

## Consequences

- A use case can write through several repositories atomically.
- Forgetting the commit loses the changes without any error. Tests that share one session with the app can't detect it, so write use cases are also tested with one connection per request (`test_unit_of_work.py`).
- A use case that validates against the current state and then writes must lock the row first (`get_for_owner_for_update`): a transaction alone doesn't prevent two requests from deciding based on the same old value.
- If the process dies between the commit and the publish, the Event is lost (same trade-off as ADR 0001).
