#!/usr/bin/env bash
# S0.13 - Sauvegarde PostgreSQL (Linux)
# dump au format custom (-Fc), horodaté, rotation 30 jours
set -euo pipefail

DATABASE_URL_ADMIN="${DATABASE_URL_ADMIN:-}"
BACKUP_DIR="${BACKUP_DIR:-/opt/chams/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

if [[ -z "$DATABASE_URL_ADMIN" ]]; then
  echo "ERREUR: DATABASE_URL_ADMIN non défini" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
DB_NAME=$(echo "$DATABASE_URL_ADMIN" | sed -E "s|.*/([^?]+)(\?.*)?$|\1|")
FILE="${BACKUP_DIR}/${DB_NAME}-${STAMP}.dump"
TMP="${FILE}.tmp"

pg_dump "$DATABASE_URL_ADMIN" -Fc -Z 6 -f "$TMP"
mv "$TMP" "$FILE"

# Rotation
find "$BACKUP_DIR" -maxdepth 1 -name "${DB_NAME}-*.dump" -mtime +"$RETENTION_DAYS" -delete

echo "status=ok"
echo "file=$FILE"
echo "size=$(stat -c%s "$FILE")"
echo "database=$DB_NAME"
echo "timestamp=$STAMP"
echo "retentionDays=$RETENTION_DAYS"
