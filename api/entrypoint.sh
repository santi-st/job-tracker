#!/bin/sh
# Applies pending migrations and then runs the container's command
# (uvicorn, pytest, alembic...). `exec` replaces the shell so the process
# receives signals (SIGTERM) directly.
set -e
alembic upgrade head
exec "$@"
