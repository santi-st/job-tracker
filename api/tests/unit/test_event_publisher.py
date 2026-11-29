from unittest.mock import Mock

from fastapi import BackgroundTasks

from app.integrations.event_publisher import BackgroundTasksEventPublisher
from app.schemas.events import ApplicationCreatedData, ApplicationCreatedEvent, Recipient


def test_publish_schedules_delivery_instead_of_sending_inline():
    background_tasks = BackgroundTasks()
    client = Mock()
    event = ApplicationCreatedEvent(
        recipient=Recipient(email="ana@example.com"),
        data=ApplicationCreatedData(application_id=1, company="Acme", position="Dev"),
    )

    BackgroundTasksEventPublisher(background_tasks, client).publish(event)

    client.send.assert_not_called()
    task = background_tasks.tasks[0]
    assert task.func is client.send
    assert task.args == (event,)
