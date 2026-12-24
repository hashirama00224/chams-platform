#!/bin/sh
# Démarrage Railway : migrations (idempotent), puis API.
# Le seed admin ne s'exécute que si ADMIN_EMAIL et ADMIN_PASSWORD sont fournis ;
# il ne modifie jamais un compte existant.
set -e
ADMIN_URL="${DATABASE_URL_ADMIN:-$DATABASE_URL}"

echo "[start] Application des migrations Prisma..."
DATABASE_URL="$ADMIN_URL" node node_modules/prisma/build/index.js migrate deploy

if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  echo "[start] Vérification du compte administrateur..."
  DATABASE_URL="$ADMIN_URL" TENANT_SLUG="${TENANT_SLUG:-$DEFAULT_TENANT_SLUG}" node dist/prisma/seed.prod.js
fi

echo "[start] Démarrage de l'API..."
exec node dist/src/main
