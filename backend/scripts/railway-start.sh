#!/bin/sh
# Démarrage Railway : migrations + seed admin (idempotent) puis API.
set -e
ADMIN_URL="${DATABASE_URL_ADMIN:-$DATABASE_URL}"
DATABASE_URL="$ADMIN_URL" npx prisma migrate deploy
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  DATABASE_URL="$ADMIN_URL" TENANT_SLUG="${TENANT_SLUG:-$DEFAULT_TENANT_SLUG}" npx ts-node prisma/seed.prod.ts
fi
exec node dist/src/main
