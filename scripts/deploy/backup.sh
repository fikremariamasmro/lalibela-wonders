#!/usr/bin/env bash
# A backup before every deploy and nightly (offsite-backup.sh): the database (pg_dump custom format, so pg_restore can
# check and restore it) and the data-protection key ring (without it, encrypted fields in queued emails and sign-in
# tokens can't be read after a restore). Kept BACKUP_KEEP_DAYS days in BACKUP_DIR. Run from the deploy directory.
# Prints "Backup done: <folder>" for the scripts that follow it.
set -euo pipefail

compose=(docker compose --env-file .env -f "${COMPOSE_FILE_PATH:-docker-compose.prod.yml}")
root="${BACKUP_DIR:-backups}"
mkdir -p "$root"
chmod 700 "$root"

if [ -z "$("${compose[@]}" ps -q postgres 2>/dev/null)" ]; then
  echo "No database running yet: nothing to back up."
  exit 0
fi

# Read KEY=value lines without running them as shell, so a value can't execute anything.
val() { grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
db="$(val POSTGRES_DB)"; db="${db:-lalibela}"
user="$(val POSTGRES_USER)"; user="${user:-lalibela}"
dir="$root/$(date -u +%Y%m%dT%H%M%SZ)"
umask 077
mkdir -p "$dir"

"${compose[@]}" exec -T postgres pg_dump -U "$user" -d "$db" --no-owner --format=custom --compress=9 > "$dir/database.dump"
if [ -n "$("${compose[@]}" ps -q api 2>/dev/null)" ]; then
  "${compose[@]}" exec -T api tar czf - -C /app dp-keys > "$dir/dp-keys.tar.gz"
else
  echo "The API isn't running: the key ring isn't in this backup."
fi
printf 'database=%s\ncreated=%s\ngit=%s\n' "$db" "$(date -u +%FT%TZ)" "$(git rev-parse --short HEAD 2>/dev/null || echo unknown)" > "$dir/backup.txt"

echo "Backup done: $dir ($(du -sh "$dir" | cut -f1))"
find "$root" -mindepth 1 -maxdepth 1 -type d -name '20*' -mtime +"${BACKUP_KEEP_DAYS:-14}" -exec rm -rf {} +
