from fastapi import BackgroundTasks

from app.integrations.notifier_client import NotifierClient
from app.schemas.events import Event


class BackgroundTasksEventPublisher:
    """Implements the EventPublisher port with FastAPI's BackgroundTasks.

    The task runs in the same process, AFTER the response is sent: the client
    doesn't wait for the notifier. If the process dies first, the Event is lost (ADR 0001).
    """

    def __init__(self, background_tasks: BackgroundTasks, client: NotifierClient) -> None:
        self._background_tasks = background_tasks
        self._client = client

    def publish(self, event: Event) -> None:
        self._background_tasks.add_task(self._client.send, event)
