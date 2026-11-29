# notifier — Node.js + Express (TypeScript)

Recibe Eventos de la API (`POST /notify`), los valida y genera una Notificación. En la etapa 1, "enviar" una Notificación es loguearla.

## Levantarlo

Desde la raíz del repo: `docker compose up --build`. Escucha en http://localhost:3000.

Para pegarle a mano:

```bash
curl -X POST localhost:3000/notify \
  -H "Content-Type: application/json" \
  -H "X-Internal-Token: <INTERNAL_TOKEN de tu .env>" \
  -d '{"event_id":"6f1c2a8e-6c1b-4f7e-9a51-2a7d6b0c9e11","type":"application.created","occurred_at":"2026-11-29T15:00:00Z","recipient":{"email":"ana@example.com"},"data":{"application_id":1,"company":"Acme","position":"Dev"}}'
```

Los logs se ven con `docker compose logs -f notifier`.

## Variables de entorno

| Variable | Para qué |
|---|---|
| `PORT` | Puerto HTTP (default 3000). |
| `INTERNAL_TOKEN` | Secreto que tiene que mandar la API en `X-Internal-Token` (mínimo 16 caracteres). |
| `LOG_LEVEL` | Nivel de pino (default `info`). |

Se validan con zod al arrancar (`src/config/env.ts`): si falta una, el proceso no levanta.

## Scripts

```bash
docker compose exec notifier npm test                 # Vitest
docker compose exec notifier npm test -- --coverage
docker compose exec notifier npm run typecheck        # tsc --noEmit
docker compose exec notifier npm run lint             # ESLint (incluye complexity ≤ 10)
```

Si cambiás dependencias en `package.json`, reconstruí la imagen: `docker compose up --build notifier`. El `node_modules` vive en un volumen anónimo, no en tu disco. Para que compose no reuse el volumen viejo, usá `docker compose up --build --renew-anon-volumes notifier`.

## TypeScript sin compilar

Node 24 ejecuta `.ts` directamente: borra las anotaciones de tipo antes de correr el código (*type stripping*). Por eso no hay carpeta `dist/` ni paso de build. Dos consecuencias:

- **Node no chequea tipos.** Un error de tipos no impide que el código corra. El chequeo lo hace `npm run typecheck`.
- **Solo vale sintaxis "borrable".** Nada de `enum`, `namespace` ni parameter properties en constructores (`erasableSyntaxOnly` en el `tsconfig.json` lo impide). Los imports llevan la extensión `.ts`.

La alternativa clásica es compilar con `tsc` a `dist/` en un Dockerfile multi-stage y correr `node dist/index.js` en producción. Vale la pena conocerla, pero para este servicio no aporta nada.

## Estructura

```
src/
  index.ts       Arranque: config → dependencias → app.listen. Shutdown ordenado con SIGTERM.
  app.ts         Arma la app de Express (testeable sin abrir un puerto)
  routes/        Endpoints y su cadena de middlewares
  controllers/   Leen el request, llaman al service, arman la respuesta
  services/      Qué hacer con un Evento (qué mensaje, a quién)
  middlewares/   Token interno, validación de body, 404 y manejo de errores
  schemas/       Contrato de Eventos en zod (espejo de api/app/schemas/events.py)
  config/        Variables de entorno y logger
```

Un request a `POST /notify` pasa por `express.json()` → `requireInternalToken` → `validateBody(eventSchema)` → controller → `notificationService.notify`. Si algo lanza un error, Express saltea el resto y va directo a `errorHandler`.

## Fuera de Docker (opcional)

```bash
npm install
INTERNAL_TOKEN=un-token-de-16-caracteres npm run dev
```
