# La API avisa al notifier por HTTP directo, sin cola de mensajes

La API le manda cada Evento al notifier con un `POST /notify` dentro de un `BackgroundTasks` de FastAPI, después de responder. No hay broker (Redis, RabbitMQ) en el medio. Con un solo consumidor, poco volumen y notificaciones que no son críticas, una cola sería infraestructura sin un problema que resolver. Además, dejarla fuera a propósito es lo que permite discutir con un caso real cuándo hace falta.

## Consequences

- Si el notifier está caído, el Evento se pierde: la API lo loguea y sigue, y la operación del Usuario nunca falla por esto. Por eso cada Evento lleva `event_id`, para cuando haya reintentos y haga falta deduplicar.
- `BackgroundTasks` corre en el mismo proceso que la API: si el contenedor se reinicia con tareas pendientes, se pierden.
- La señal para pasar a una cola es cualquiera de estas: necesitar entrega garantizada o reintentos, más de un consumidor del mismo Evento, o disparos programados (recordatorios a una hora futura) que no dependan de un request.
