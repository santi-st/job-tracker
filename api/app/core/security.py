"""Primitivas criptográficas: hash de passwords y JWT. Sin conocimiento del dominio."""

import asyncio
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

_password_hash = PasswordHash.recommended()  # argon2id


class InvalidTokenError(Exception):
    """El token no se pudo validar: firma inválida, expirado o mal formado."""


@dataclass(frozen=True)
class TokenConfig:
    secret: str
    algorithm: str
    expire_minutes: int


# Argon2 es CPU-bound a propósito (~decenas de ms). Si lo corriéramos directo
# dentro de un `async def`, bloquearía el event loop y frenaría todos los demás
# requests mientras tanto (ver ADR 0002). `to_thread` lo manda a un thread aparte.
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
    """Devuelve el `sub` del token, o levanta InvalidTokenError."""
    try:
        payload = jwt.decode(token, config.secret, algorithms=[config.algorithm])
    except jwt.PyJWTError as exc:
        raise InvalidTokenError(str(exc)) from exc
    return payload["sub"]
