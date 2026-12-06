"""Cryptographic primitives: password hashing and JWT. No domain knowledge."""

import asyncio
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

_password_hash = PasswordHash.recommended()  # argon2id

# A hash of a random password nobody knows, with the same parameters as the real ones.
# Verifying against it costs exactly as much as verifying a real password, which is the
# point: see AuthService.authenticate. Computed once, at import (~tens of ms).
DUMMY_PASSWORD_HASH = _password_hash.hash(secrets.token_urlsafe(32))


class InvalidTokenError(Exception):
    """The token couldn't be validated: invalid signature, expired or malformed."""


@dataclass(frozen=True)
class TokenConfig:
    secret: str
    algorithm: str
    expire_minutes: int


# Argon2 is CPU-bound on purpose (~tens of ms). If we ran it directly inside an
# `async def`, it would block the event loop and stall every other request in the
# meantime (see ADR 0002). `to_thread` sends it to a separate thread.
async def hash_password(password: str) -> str:
    return await asyncio.to_thread(_password_hash.hash, password)


async def verify_password(password: str, hashed: str) -> bool:
    return await asyncio.to_thread(_password_hash.verify, password, hashed)


def create_access_token(subject: str, config: TokenConfig, now: datetime | None = None) -> str:
    issued_at = now or datetime.now(UTC)
    payload = {
        "sub": subject,
        "iat": issued_at,
        "exp": issued_at + timedelta(minutes=config.expire_minutes),
    }
    return jwt.encode(payload, config.secret, algorithm=config.algorithm)


def decode_access_token(token: str, config: TokenConfig) -> str:
    """Returns the token's `sub`, or raises InvalidTokenError."""
    try:
        payload = jwt.decode(token, config.secret, algorithms=[config.algorithm])
    except jwt.PyJWTError as exc:
        raise InvalidTokenError(str(exc)) from exc
    return payload["sub"]
