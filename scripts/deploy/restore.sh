#!/usr/bin/env bash
# Puts a backup back: the database, the key ring, and any picture missing from the files volume (from the mirror). It REPLACES the live data, so it asks for the database name
# first, takes a backup of what is there now, and stops the apps while it works. Run from the deploy directory.
#   bash scripts/deploy/restore.sh backups/20261202T020000Z
set -euo pipefail
dir="${1:?Give a backup folder, for example backups/20261202T020000Z}"
[ -f "$dir/database.dump" ] || { echo "No database.dump in $dir"; exit 1; }
compose=(docker compose --env-file .env -f "${COMPOSE_FILE_PATH:-docker-compose.prod.yml}")
val() { grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
db="$(val POSTGRES_DB)"; db="${db:-lalibela}"
user="$(val POSTGRES_USER)"; user="${user:-lalibela}"

echo "This replaces database '$db' and the key ring with the backup in $dir ($(sed -n 's/^created=//p' "$dir/backup.txt" 2>/dev/null))."
read -r -p "Type the database name to go on: " answer
[ "$answer" = "$db" ] || { echo "Not restored."; exit 1; }

echo "== Backing up what is there now"
bash scripts/deploy/backup.sh
echo "== Stopping the apps"
"${compose[@]}" stop worker web shop media admin api
echo "== Restoring the database"
"${compose[@]}" exec -T postgres pg_restore -U "$user" -d "$db" --clean --if-exists --no-owner --single-transaction --exit-on-error < "$dir/database.dump"
if [ -f "$dir/dp-keys.tar.gz" ]; then
  echo "== Restoring the key ring"
  "${compose[@]}" run --rm --no-deps -T --entrypoint sh api -c 'rm -rf /app/dp-keys/* && tar xzf - -C /app' < "$dir/dp-keys.tar.gz"
fi
if [ -d "${BACKUP_DIR:-backups}/files" ]; then
  echo "== Putting back missing pictures from the mirror"
  "${compose[@]}" run --rm --no-deps -T --user root -v "$(cd "${BACKUP_DIR:-backups}/files" && pwd):/mirror:ro" --entrypoint sh api -c \
    'cp -a /mirror/. /app/files/ && chown -R app:app /app/files'
fi
echo "== Starting the apps"
"${compose[@]}" up -d
echo "Restored from $dir. Check the admin and the sites, then note it in docs/releases/."
