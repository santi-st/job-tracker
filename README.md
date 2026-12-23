# Job Tracker

Job search tracker: a FastAPI API, a Node/Express (TypeScript) notifier and a Next.js frontend, all running under Docker Compose.

```bash
cp .env.example .env     # change the secrets
docker compose up --build
```

| Service | URL | Docs |
|---|---|---|
| frontend | http://localhost:3001 | [frontend/README.md](frontend/README.md) |
| API | http://localhost:8000/docs | [api/README.md](api/README.md) |
| notifier | http://localhost:3000/health | [notifier/README.md](notifier/README.md) |
| worker | no port: `docker compose logs -f worker` | [api/README.md](api/README.md#reminders-worker) |
| Postgres | only inside the compose network | |

- Architecture overview (diagrams + rationale): [docs/architecture.md](docs/architecture.md)
- Domain glossary: [CONTEXT.md](CONTEXT.md)
- Architecture decisions: [docs/adr/](docs/adr/)
- FastAPI vs Django REST Framework, through this API: [api/docs/fastapi-vs-drf.md](api/docs/fastapi-vs-drf.md)

## License

[MIT](LICENSE)
