#!/bin/sh
# Aplica las migraciones pendientes y después ejecuta el comando del contenedor
# (uvicorn, pytest, alembic...). `exec` reemplaza al shell para que el proceso
# reciba las señales (SIGTERM) directamente.
set -e
alembic upgrade head
exec "$@"
