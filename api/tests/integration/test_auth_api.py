from tests.integration.conftest import register_and_login


async def test_registered_user_can_log_in_and_see_their_profile(client):
    headers = await register_and_login(client, email="ana@example.com")

    response = await client.get("/auth/me", headers=headers)

    assert response.status_code == 200
    assert response.json()["email"] == "ana@example.com"


async def test_register_does_not_expose_the_password_hash(client):
    response = await client.post(
        "/auth/register", json={"email": "ana@example.com", "password": "s3cret-pass"}
    )

    assert response.status_code == 201
    assert "hashed_password" not in response.json()


async def test_register_rejects_duplicate_email_ignoring_case(client):
    await client.post(
        "/auth/register", json={"email": "ana@example.com", "password": "s3cret-pass"}
    )

    response = await client.post(
        "/auth/register", json={"email": "ANA@example.com", "password": "s3cret-pass"}
    )

    assert response.status_code == 409


async def test_login_with_wrong_password_returns_401(client):
    await client.post(
        "/auth/register", json={"email": "ana@example.com", "password": "s3cret-pass"}
    )

    response = await client.post(
        "/auth/login", data={"username": "ana@example.com", "password": "wrong-pass"}
    )

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


async def test_protected_endpoint_without_token_returns_401(client):
    response = await client.get("/auth/me")

    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


async def test_missing_and_invalid_token_are_the_same_error(client):
    # The client handles one case ("log in again"), not two with different codes.
    missing = await client.get("/auth/me")
    invalid = await client.get("/auth/me", headers={"Authorization": "Bearer garbage"})

    assert missing.json() == invalid.json()
    assert missing.json()["code"] == "not_authenticated"


async def test_protected_endpoint_with_invalid_token_returns_401(client):
    response = await client.get("/auth/me", headers={"Authorization": "Bearer garbage"})

    assert response.status_code == 401


async def test_register_validation_error_does_not_echo_the_password(client):
    response = await client.post(
        "/auth/register", json={"email": "not-an-email", "password": "s3cret-pass"}
    )

    assert response.status_code == 422
    assert "s3cret-pass" not in response.text
