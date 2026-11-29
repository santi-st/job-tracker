# SQLAlchemy en modo async

La API usa SQLAlchemy 2.0 async con `asyncpg` y endpoints `async def`, en lugar del modo sync (que FastAPI correría en un threadpool). Para esta carga, el modo sync sería más simple y alcanzaría igual. Elegimos async porque el objetivo del proyecto es dominar el modelo de concurrencia de FastAPI y poder compararlo con el event loop de Node.

## Consequences

- No hay lazy loading: las relaciones se cargan explícitamente (`selectinload`), y acceder a una relación no cargada falla en vez de disparar una query escondida.
- Una llamada bloqueante dentro de un `async def` (librería sync, `time.sleep`) frena todo el event loop. Hay que revisarlo en cada dependencia nueva.
- Los tests necesitan `pytest-asyncio` y fixtures de sesión async.
