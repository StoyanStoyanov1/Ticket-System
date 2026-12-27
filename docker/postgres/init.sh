#!/bin/bash
set -euo pipefail

create_database() {
  local name="$1"
  local password="$2"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" -v password="$password" <<SQL
CREATE ROLE ${name}_svc LOGIN PASSWORD :'password';
CREATE DATABASE ${name}_db OWNER ${name}_svc;
REVOKE CONNECT ON DATABASE ${name}_db FROM PUBLIC;
SQL
}

create_database user "$USER_DB_PASSWORD"
create_database event "$EVENT_DB_PASSWORD"
create_database booking "$BOOKING_DB_PASSWORD"
create_database notification "$NOTIFICATION_DB_PASSWORD"
