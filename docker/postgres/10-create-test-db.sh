#!/bin/sh
# Creates the database used by the API's integration tests.
# Runs only when the Postgres volume is initialized (empty volume).
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -c "CREATE DATABASE \"$POSTGRES_TEST_DB\";"
