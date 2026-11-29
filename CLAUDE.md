# CLAUDE.md

## Qué es este proyecto

Proyecto de aprendizaje y práctica, en desarrollo continuo (no es un hack de un fin de semana). Nace como preparación para procesos de búsqueda laboral que piden **FastAPI** y/o **Node.js** en el backend (por ejemplo Muttdata — puesto Python Fullstack Engineer Senior, pide Node.js y/o Python con FastAPI o similar), pero el objetivo va más allá de una entrevista puntual: es ganar soltura real en ambos stacks, con Docker como base de todo el entorno.

Mi experiencia real es Python/Django/DRF (fuerte). **FastAPI y Node.js son los dos puntos a reforzar**, así que el proyecto toca ambos a propósito.

No es para producción ni portfolio pulido en el sentido de "impresionar a simple vista" — es para tener ejemplos concretos y propios que pueda explicar con solidez, y para que el código en sí sea honesto sobre lo que entiendo y lo que estoy aprendiendo.

## Sobre mí (contexto para vos, Claude)

- Santiago Miró, Senior Full Stack Developer, Buenos Aires, Argentina. 6+ años como desarrollador.
- Stack fuerte: Python, Django, DRF, React, Next.js, TypeScript, PostgreSQL, GraphQL, Docker, GCP/GKE, Celery/Redis/RQ, TDD.
- **FastAPI**: lo usé en casos puntuales, no es mi herramienta principal. Conozco los conceptos (Pydantic, async, inyección de dependencias con `Depends`) pero quiero practicarlo de verdad, no solo repetir la teoría.
- **Node.js**: sin experiencia profesional. Partimos de cero acá — explicame los conceptos a medida que aparecen (event loop, callbacks/promises/async-await, cómo se estructura un proyecto Express, `package.json`, etc.) como si fuera la primera vez que toco el lenguaje. No asumas que ya sé cosas básicas del ecosistema JS/Node del lado del servidor (sí sé JS/TS del lado del cliente, por React).
- **Docker**: ya lo uso (GKE, Argo CD), así que ahí no hace falta explicarme lo básico — pero si algo es específico de cómo dockerizar un proyecto Node o un entorno multi-servicio, sí es bienvenido el detalle.
- Tengo tiempo para dedicarle en serio a esto, no es una carrera contra el reloj. Priorizá profundidad y que entienda bien lo que escribo, por sobre velocidad.

## Cómo está armado

Dos servicios, separados a propósito para practicar los dos stacks, todo corriendo bajo **Docker** (Docker es obligatorio para este proyecto, no opcional: el entorno completo se levanta con Docker Compose, incluyendo la base de datos).

Excusa funcional: un **tracker de búsqueda laboral** (dogfooding — lo uso mientras busco trabajo).

### 1. `api/` — FastAPI (Python)

API principal de la aplicación.

- **FastAPI** + **Pydantic** para modelos y validación.
- **PostgreSQL** como base de datos (SQLAlchemy + Alembic para migraciones), corriendo como contenedor propio en el compose.
- **JWT** para autenticación (login, endpoints protegidos, expiración y manejo de permisos básico).
- Entidades mínimas: `Usuario`, `Proceso` (empresa, puesto, estado, fecha de entrevista), `Nota` (notas de cada conversación con un recruiter).
- Una **tarea en segundo plano**: al crear o actualizar un `Proceso` con fecha de entrevista próxima, disparar un recordatorio. Sirve para practicar la diferencia entre `BackgroundTasks` de FastAPI (tareas cortas post-respuesta) y cuándo haría falta algo más robusto (cola tipo Celery/RQ, que ya conozco de Django).
- Tests (pytest) y README de cómo levantarlo.
- Documentación automática de OpenAPI.

### 2. `notifier/` — Node.js + Express (TypeScript)

Microservicio separado, **zona de aprendizaje principal**.

- Recibe un evento HTTP desde la API de FastAPI (por ejemplo `POST /notify`) y lo "envía" (alcanza con loguearlo o escribirlo a un archivo — no hace falta un proveedor de mail real, al menos en una primera etapa).
- Sirve para tocar con ejemplos reales en el código: event loop, `async/await`, cómo se arma un servidor Express, variables de entorno, estructura típica de un proyecto Node.
- Expandible más adelante: endpoint para listar notificaciones, persistencia propia, etc.

### Comunicación entre servicios

La API de FastAPI le pega un request al servicio de Node cuando pasa algo relevante. Es un buen ejemplo real para pensar y explicar cuándo una llamada directa alcanza y cuándo haría falta una cola de mensajes (Redis, RabbitMQ) — ir agregando esa discusión a medida que el proyecto crece, no hace falta resolverla de entrada.

### Docker

- Todo el entorno (API, notifier, Postgres, y lo que se sume) se levanta con **un solo `docker compose up`**.
- Cada servicio tiene su propio `Dockerfile`.
- Variables de entorno por `.env` / `.env.example`, nunca hardcodeadas.
- A medida que el proyecto crece, mantené el compose como la forma estándar de correr y probar todo — no una alternativa a `venv`/`npm install` sueltos, sino el camino principal.

## Arquitectura y estándares de calidad

Esto es tan parte del aprendizaje como FastAPI o Node en sí: quiero salir de este proyecto sabiendo estructurar un backend en capas, no solo "que funcione". Nada de lógica de negocio metida en los endpoints ni modelos que hacen de todo.

### Estructura en capas — `api/` (FastAPI)

Separación estricta de responsabilidades, inspirada en arquitectura limpia/hexagonal pero sin sobre-ingeniería:

```
api/app/
  routers/      # HTTP puro: recibe el request, valida con el schema, llama al service, devuelve la respuesta. Nada de lógica acá.
  schemas/      # Pydantic: contratos de entrada/salida (nunca exponer el modelo de SQLAlchemy directo)
  services/     # Lógica de negocio. No conoce HTTP ni SQL directamente.
  repositories/ # Acceso a datos (SQLAlchemy). El service no arma queries, se las pide al repository.
  integrations/ # Adaptadores a sistemas externos (cliente HTTP del notifier). Implementan los puertos de services/ports.py.
  models/       # Modelos de SQLAlchemy (persistencia)
  core/         # Config, seguridad (JWT), dependencias compartidas
  main.py
```

Regla simple para decidir dónde va cada cosa: si es "¿qué pasó en el HTTP?" → router. Si es "¿qué significa esto para el negocio?" → service. Si es "¿cómo lo guardo/consulto?" → repository.

### Estructura en capas — `notifier/` (Node/Express)

El mismo principio, aplicado a Node:

```
notifier/src/
  routes/       # Define los endpoints y delega al controller
  controllers/  # Lee el request, llama al service, arma la respuesta
  services/     # Lógica de negocio (acá vive el "qué hacer con la notificación")
  middlewares/  # Validación, manejo de errores, logging
  schemas/      # Contratos zod (espejo de los schemas de Eventos de la API)
  config/
  app.ts        # Arma la app de Express (testeable sin abrir puerto)
  index.ts      # Solo arranque
```

Nada de un único `index.ts` con todo adentro — ese es justo el espagueti que quiero evitar, y es un error típico de alguien nuevo en Node (yo).

### Métricas objetivo (ambos servicios)

No hace falta ser perfecto, pero sí tener un techo claro para detectar cuándo algo se está complicando:

- **Complejidad ciclomática (CC)**: ≤ 10 por función/método, idealmente ≤ 5. Si una función la supera, es señal de refactor (extraer función, simplificar condicionales, early returns).
- **CRAP score**: ≤ 30 como límite duro, apuntar a < 15. Como el CRAP combina complejidad y cobertura de tests, una función compleja *sin* tests la dispara rápido — la salida casi siempre es simplificar o testear, no ignorar.
- **DRY**: cero lógica de negocio duplicada entre capas o entre servicios. Duplicación de *estructura* (dos routers con forma parecida) está bien; duplicación de *decisiones* (la misma validación o regla escrita dos veces) no.
- Estas métricas son una señal, no un objetivo en sí mismo — si bajar un número implica una abstracción forzada y menos legible, decímelo y lo discutimos.

### Testing

- **Pirámide de tests**: mayoría de unit tests (rápidos, sin IO real), pocos tests de integración (contra Postgres real, vía Docker) para los flujos críticos (auth, el flujo de notificación end-to-end).
- **Unit tests**: siguen AAA (Arrange-Act-Assert) y los principios FIRST (Fast, Independent, Repeatable, Self-validating, Timely). Un concepto por test, nombres que describen el comportamiento esperado, no la implementación.
- En `api/`: los **services** se testean mockeando el repository (no pegan contra la base real); los **repositories** se testean con integración real contra Postgres.
- En `notifier/`: los **services** se testean mockeados; las rutas/controllers con tests de integración livianos (supertest o similar).
- Cobertura objetivo: ≥ 80% en `services/` y `repositories/` (donde vive la lógica que importa), sin perseguir 100% en capas triviales (routers finos, schemas).

## Cómo quiero que trabajes conmigo acá

- Priorizá que el proyecto funcione de punta a punta en cada etapa (ver abajo) antes de sumar la siguiente.
- Cuando escribas código Node/Express, agregá comentarios breves explicando el *por qué* de los patrones que no son obvios viniendo de Python/Django (por qué algo es async, qué hace un middleware, qué son `req`/`res`).
- Dejá un `README.md` en cada servicio con cómo levantarlo (dentro y fuera de Docker si aplica, variables de entorno, cómo correr migraciones, cómo correr tests).
- Al final de cada sesión de trabajo, un resumen corto de qué quedó funcionando y qué sigue — para tener claro el estado real del proyecto en cualquier momento.
- Antes de dar una etapa por cerrada, corré el skill `verificacion-calidad` (ver `.claude/skills/verificacion-calidad/SKILL.md`) y mostrame el resultado. Si algo no pasa el umbral, lo arreglamos antes de avanzar — no se acumula deuda de una etapa a la siguiente.

## Etapas (por objetivo, no por fecha)

El proyecto avanza por etapas. No hay fechas fijas — cada etapa se da por terminada cuando se cumple su objetivo, no por el calendario.

1. **Base funcional**: ambos servicios arrancan con Docker Compose, con la estructura en capas ya aplicada desde el inicio (no se arranca espagueti para "ordenar después"). La API tiene JWT y CRUD básico de `Proceso` contra Postgres, y el notifier recibe y loguea un evento de prueba desde la API.
2. **Tarea en segundo plano real**: la API dispara el aviso al notifier automáticamente según la fecha de entrevista de un `Proceso`, con tests unitarios (service mockeado) y al menos un test de integración del flujo completo.
3. **Solidez de Node**: estructura más prolija del notifier (rutas/controllers/services separados, manejo de errores, validación de entrada), y que pueda explicar con soltura el event loop y async/await con ejemplos propios del código ya escrito.
4. **Solidez de FastAPI**: revisar permisos, manejo de errores HTTP, documentación OpenAPI completa, y comparar con criterio frente a Django/DRF.
5. **Extensión abierta**: a partir de acá, sumar lo que tenga sentido (frontend en Next.js para consumir la API, otra entidad, otra integración) según lo que vaya necesitando para la búsqueda laboral o simplemente para seguir aprendiendo.

Cada etapa se cierra solo si pasa el skill de verificación de calidad (umbrales de complejidad/CRAP/cobertura de la sección anterior).

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
