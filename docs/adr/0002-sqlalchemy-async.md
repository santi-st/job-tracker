# SQLAlchemy in async mode

The API uses async SQLAlchemy 2.0 with `asyncpg` and `async def` endpoints, instead of sync mode (which FastAPI would run in a threadpool). For this load, sync mode would be simpler and would be enough. We chose async because the project's goal is to master FastAPI's concurrency model and be able to compare it with Node's event loop.

## Consequences

- There's no lazy loading: related data is fetched with explicit queries (for example, `next_by_application` gets the next Interview of every listed Job Application at once), and accessing an unloaded relationship fails instead of firing a hidden query.
- A blocking call inside an `async def` (sync library, `time.sleep`) stalls the whole event loop. Check this with every new dependency.
- Tests need `pytest-asyncio` and async session fixtures.
