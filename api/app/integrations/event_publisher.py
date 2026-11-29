from fastapi import BackgroundTasks

from app.integrations.notifier_client import NotifierClient
from app.schemas.events import Event


class BackgroundTasksEventPublisher:
    """Implementa el puerto EventPublisher con los BackgroundTasks de FastAPI.

    La tarea corre en el mismo proceso, DESPUÉS de mandar la respuesta: el cliente
    no espera al notifier. Si el proceso muere antes, el Evento se pierde (ADR 0001).
    """

    def __init__(self, background_tasks: BackgroundTasks, client: NotifierClient) -> None:
        self._background_tasks = background_tasks
        self._client = client

    def publish(self, event: Event) -> None:
        self._background_tasks.add_task(self._client.send, event)
