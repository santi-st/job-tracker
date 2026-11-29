# Job Tracker

Tracker de búsqueda laboral con dos servicios: una API en FastAPI y un notifier en Node/Express (TypeScript), todo bajo Docker Compose.

```bash
cp .env.example .env     # cambiá los secretos
docker compose up --build
```

| Servicio | URL | Docs |
|---|---|---|
| API | http://localhost:8000/docs | [api/README.md](api/README.md) |
| notifier | http://localhost:3000/health | [notifier/README.md](notifier/README.md) |
| Postgres | solo dentro de la red de compose | |

- Glosario del dominio: [CONTEXT.md](CONTEXT.md)
- Decisiones de arquitectura: [docs/adr/](docs/adr/)
