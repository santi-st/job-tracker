import pytest

from app.models.job_application import ApplicationStatus, JobApplication
from app.repositories.job_application_repository import JobApplicationRepository
from app.repositories.user_repository import UserRepository


@pytest.fixture
async def owner(session):
    return await UserRepository(session).create(
        email="ana@example.com", hashed_password="hash", full_name=None
    )


@pytest.fixture
async def stranger(session):
    return await UserRepository(session).create(
        email="otro@example.com", hashed_password="hash", full_name=None
    )


@pytest.fixture
def repo(session) -> JobApplicationRepository:
    return JobApplicationRepository(session)


async def create_application(repo, owner_id, **overrides):
    fields = {"company": "Acme", "position": "Dev", "status": ApplicationStatus.APPLIED}
    return await repo.create(owner_id=owner_id, **(fields | overrides))


async def test_create_persists_status_and_timestamps(repo, owner):
    application = await create_application(repo, owner.id, status=ApplicationStatus.OFFER)

    assert application.status == ApplicationStatus.OFFER
    assert application.created_at is not None
    assert application.updated_at is not None


async def test_get_for_owner_returns_owned_application(repo, owner):
    application = await create_application(repo, owner.id)

    assert await repo.get_for_owner(application.id, owner.id) == application


async def test_get_for_owner_hides_applications_of_other_users(repo, owner, stranger):
    application = await create_application(repo, owner.id)

    assert await repo.get_for_owner(application.id, stranger.id) is None


async def test_list_for_owner_returns_only_owned_newest_first(repo, owner, stranger):
    first = await create_application(repo, owner.id, company="First")
    second = await create_application(repo, owner.id, company="Second")
    await create_application(repo, stranger.id, company="Not mine")

    result = await repo.list_for_owner(owner.id, status=None, limit=50, offset=0)

    assert result == [second, first]


async def test_list_for_owner_filters_by_status(repo, owner):
    await create_application(repo, owner.id, status=ApplicationStatus.APPLIED)
    offer = await create_application(repo, owner.id, status=ApplicationStatus.OFFER)

    result = await repo.list_for_owner(owner.id, status=ApplicationStatus.OFFER, limit=50, offset=0)

    assert result == [offer]


async def test_list_for_owner_paginates(repo, owner):
    for index in range(3):
        await create_application(repo, owner.id, company=f"Company {index}")

    page = await repo.list_for_owner(owner.id, status=None, limit=2, offset=2)

    assert [application.company for application in page] == ["Company 0"]


async def test_update_changes_only_given_fields(repo, owner):
    application = await create_application(repo, owner.id, company="Acme")

    updated = await repo.update(application, {"status": ApplicationStatus.REJECTED})

    assert updated.status == ApplicationStatus.REJECTED
    assert updated.company == "Acme"


async def test_create_leaves_the_commit_to_the_caller(repo, session, owner):
    owner_id = owner.id
    await session.commit()
    application = await create_application(repo, owner_id)
    application_id = application.id

    await session.rollback()

    assert await repo.get_for_owner(application_id, owner_id) is None


async def test_update_leaves_the_commit_to_the_caller(repo, session, owner):
    application = await create_application(repo, owner.id, company="Acme")
    await session.commit()
    await repo.update(application, {"company": "Globex"})

    await session.rollback()

    await session.refresh(application)
    assert application.company == "Acme"


async def test_delete_leaves_the_commit_to_the_caller(repo, session, owner):
    application = await create_application(repo, owner.id)
    application_id, owner_id = application.id, owner.id
    await session.commit()
    await repo.delete(application)

    await session.rollback()

    assert await repo.get_for_owner(application_id, owner_id) is not None


async def test_get_for_owner_for_update_hides_applications_of_other_users(repo, owner, stranger):
    application = await create_application(repo, owner.id)

    assert await repo.get_for_owner_for_update(application.id, owner.id) == application
    assert await repo.get_for_owner_for_update(application.id, stranger.id) is None


async def test_get_for_owner_for_update_replaces_stale_data_in_memory(repo, session, owner):
    application = await create_application(repo, owner.id, company="Acme")
    # Core UPDATE that the session doesn't know about, as another connection would do.
    table = JobApplication.__table__
    connection = await session.connection()
    await connection.execute(table.update().values(company="Globex"))

    locked = await repo.get_for_owner_for_update(application.id, owner.id)

    assert locked.company == "Globex"


async def test_delete_removes_the_application(repo, owner):
    application = await create_application(repo, owner.id)

    await repo.delete(application)

    assert await repo.get_for_owner(application.id, owner.id) is None
