#!/bin/sh
# Crea la base que usan los tests de integración de la API.
# Corre solo cuando se inicializa el volumen de Postgres (volumen vacío).
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -c "CREATE DATABASE \"$POSTGRES_TEST_DB\";"
