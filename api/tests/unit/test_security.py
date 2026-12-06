from datetime import UTC, datetime, timedelta

import pytest

from app.core.security import (
    DUMMY_PASSWORD_HASH,
    InvalidTokenError,
    TokenConfig,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)

CONFIG = TokenConfig(
    secret="test-secret-with-enough-length-1234", algorithm="HS256", expire_minutes=30
)


async def test_hashed_password_verifies_against_original():
    hashed = await hash_password("correct horse")

    assert await verify_password("correct horse", hashed)


async def test_hashed_password_rejects_a_different_password():
    hashed = await hash_password("correct horse")

    assert not await verify_password("battery staple", hashed)


async def test_dummy_hash_costs_the_same_as_a_real_one():
    # "$argon2id$v=19$m=65536,t=3,p=4$<salt>$<hash>": everything before the salt is the
    # algorithm and its cost. Same cost, same time to verify.
    real = await hash_password("correct horse")

    assert DUMMY_PASSWORD_HASH.rsplit("$", 2)[0] == real.rsplit("$", 2)[0]


async def test_dummy_hash_never_verifies():
    # Nobody knows the password behind it: not even an empty one matches.
    assert not await verify_password("", DUMMY_PASSWORD_HASH)


def test_access_token_round_trips_its_subject():
    token = create_access_token("42", CONFIG)

    assert decode_access_token(token, CONFIG) == "42"


def test_expired_token_is_rejected():
    issued_long_ago = datetime.now(UTC) - timedelta(minutes=CONFIG.expire_minutes + 1)
    token = create_access_token("42", CONFIG, now=issued_long_ago)

    with pytest.raises(InvalidTokenError):
        decode_access_token(token, CONFIG)


def test_token_signed_with_another_secret_is_rejected():
    other = TokenConfig(
        secret="another-secret-with-enough-length-99", algorithm="HS256", expire_minutes=30
    )
    token = create_access_token("42", other)

    with pytest.raises(InvalidTokenError):
        decode_access_token(token, CONFIG)
