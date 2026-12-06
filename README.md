# Job Tracker

Job search tracker with two services: a FastAPI API and a Node/Express (TypeScript) notifier, all running under Docker Compose.

```bash
cp .env.example .env     # change the secrets
docker compose up --build
```

| Service | URL | Docs |
|---|---|---|
| API | http://localhost:8000/docs | [api/README.md](api/README.md) |
| notifier | http://localhost:3000/health | [notifier/README.md](notifier/README.md) |
| worker | no port: `docker compose logs -f worker` | [api/README.md](api/README.md#reminders-worker) |
| Postgres | only inside the compose network | |

- Architecture overview (diagrams + rationale): [docs/architecture.md](docs/architecture.md)
- Domain glossary: [CONTEXT.md](CONTEXT.md)
- Architecture decisions: [docs/adr/](docs/adr/)
- FastAPI vs Django REST Framework, through this API: [api/docs/fastapi-vs-drf.md](api/docs/fastapi-vs-drf.md)
