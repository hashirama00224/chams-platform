#!/usr/bin/env bash
# S0.13 - Test de restauration PostgreSQL (Linux)
# Restaure le dernier dump dans une base temporaire *_test, compare les comptages
set -euo pipefail

DATABASE_URL_ADMIN="${DATABASE_URL_ADMIN:-}"
BACKUP_DIR="${BACKUP_DIR:-/opt/chams/backups}"
RESTORE_DB_NAME="${RESTORE_DATABASE_NAME:-}"

if [[ -z "$DATABASE_URL_ADMIN" ]]; then
  echo "ERREUR: DATABASE_URL_ADMIN non défini" >&2
  exit 1
fi

# Parse URL
DB_URL="$DATABASE_URL_ADMIN"
SOURCE_DB=$(echo "$DB_URL" | sed -E "s|.*/([^?]+)(\?.*)?$|\1|")
if [[ -z "$RESTORE_DB_NAME" ]]; then
  RESTORE_DB_NAME="${SOURCE_DB}_restore_test"
fi

if [[ ! "$RESTORE_DB_NAME" =~ _test$ ]]; then
  echo "ERREUR: la base de restauration doit se terminer par _test" >&2
  exit 1
fi
if [[ "$RESTORE_DB_NAME" == "$SOURCE_DB" ]]; then
  echo "ERREUR: la base de restauration ne peut pas être la base source" >&2
  exit 1
fi

# Trouver le dernier dump
DUMP=$(ls -1t "${BACKUP_DIR}/${SOURCE_DB}-"*.dump 2>/dev/null | head -1)
if [[ -z "$DUMP" ]]; then
  echo "ERREUR: aucun dump trouvé dans $BACKUP_DIR pour $SOURCE_DB" >&2
  exit 1
fi

# Recréer la base temporaire
dropdb --if-exists "$RESTORE_DB_NAME" 2>/dev/null || true
createdb "$RESTORE_DB_NAME"
pg_restore --no-owner --no-privileges -d "$RESTORE_DB_NAME" "$DUMP"

# Tables à vérifier
TABLES=(tenants users clients produits commandes lignes_commande paiements audit_logs)

echo "Comparaison des comptages :"
printf "%-20s %10s %10s %s\n" "TABLE" "SOURCE" "RESTORED" "MATCH"
ALL_OK=true
for T in "${TABLES[@]}"; do
  SRC=$(psql "$DB_URL" -t -A -c "SELECT COUNT(*) FROM \"$T\";" 2>/dev/null || echo "")
  RST=$(psql -d "$RESTORE_DB_NAME" -t -A -c "SELECT COUNT(*) FROM \"$T\";" 2>/dev/null || echo "")
  SRC=${SRC//[^0-9]/}
  RST=${RST//[^0-9]/}
  if [[ "$SRC" == "$RST" ]]; then MATCH="?"; else MATCH="?"; ALL_OK=false; fi
  printf "%-20s %10s %10s %s\n" "$T" "$SRC" "$RST" "$MATCH"
done

# Nettoyage
dropdb "$RESTORE_DB_NAME" 2>/dev/null || true

if [[ "$ALL_OK" == "true" ]]; then
  echo "status=ok"
  echo "dump=$DUMP"
  echo "sourceDb=$SOURCE_DB"
  echo "restoreDb=$RESTORE_DB_NAME"
  echo "verifiedTables=$(IFS=,; echo "${TABLES[*]}")"
  exit 0
else
  echo "ERREUR: des comptages diffèrent entre source et restauration" >&2
  exit 1
fi
