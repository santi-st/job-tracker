# api — FastAPI

API principal del tracker: Usuarios, autenticación JWT y CRUD de Procesos (`/applications`).
Los términos del dominio están en [`CONTEXT.md`](../CONTEXT.md).

## Levantarla

El camino estándar es Docker Compose, desde la raíz del repo:

```bash
cp .env.example .env          # la primera vez; cambiá los secretos
docker compose up --build
```

- API: http://localhost:8000
- Swagger (OpenAPI): http://localhost:8000/docs. El botón **Authorize** usa `/auth/login`: en *username* va el email.

Las migraciones corren solas al arrancar el contenedor (`entrypoint.sh` → `alembic upgrade head`).

## Variables de entorno

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Base principal (`postgresql+asyncpg://...`). La arma compose. |
| `TEST_DATABASE_URL` | Base de los tests de integración (`jobtracker_test`). |
| `JWT_SECRET` | Firma de los access tokens. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Duración del token (default 30). |
| `NOTIFIER_URL` | URL del notifier dentro de la red de compose. |
| `INTERNAL_TOKEN` | Secreto compartido con el notifier (header `X-Internal-Token`). |

## Tests

```bash
docker compose exec api pytest                       # con el stack levantado
docker compose run --rm api pytest --cov=app --cov-report=term-missing
```

- `tests/unit/`: services con repositories mockeados, seguridad, schemas y cliente del notifier (`httpx.MockTransport`). No tocan la base.
- `tests/integration/`: repositories y endpoints contra Postgres real. Cada test corre en una transacción que se revierte al final.

La base `jobtracker_test` la crea `docker/postgres/10-create-test-db.sh`, **solo la primera vez que se inicializa el volumen**. Si el volumen ya existía de antes, recrealo con `docker compose down -v`.

## Migraciones

```bash
docker compose exec api alembic revision --autogenerate -m "descripción"
docker compose exec api alembic upgrade head
docker compose exec api alembic downgrade -1
```

## Calidad

```bash
docker compose exec api ruff check app tests
docker compose exec api radon cc app -s -a -nb
```

## Estructura

```
app/
  routers/       HTTP puro: valida con el schema, llama al service, devuelve la respuesta
  schemas/       Contratos Pydantic de entrada y salida (incluido el contrato de Eventos)
  services/      Lógica de negocio, errores de dominio y puertos (EventPublisher)
  repositories/  Acceso a datos con SQLAlchemy
  integrations/  Adaptadores a sistemas externos: cliente del notifier, publisher con BackgroundTasks
  models/        Modelos de SQLAlchemy
  core/          Config, base de datos, seguridad, cableado de dependencias y mapeo de errores a HTTP
```

### Cómo viaja un Evento

1. `JobApplicationService.create` persiste el Proceso y llama a `publisher.publish(event)`. El service no sabe cómo se entrega.
2. En la app real, `publisher` es un `BackgroundTasksEventPublisher`: agenda `NotifierClient.send` como background task.
3. FastAPI manda la respuesta `201` y **después** corre la tarea, que hace `POST /notify` al notifier.
4. Si el notifier falla, se loguea un warning y listo: la operación del Usuario no se ve afectada ([ADR 0001](../docs/adr/0001-http-directo-api-notifier.md)).

## Fuera de Docker (opcional)

Hace falta un Postgres accesible y las variables de entorno exportadas:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload
```
