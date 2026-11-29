#!/usr/bin/env bash
# A compressed dump of the database before every deploy and nightly (cron), kept BACKUP_KEEP_DAYS
# days in BACKUP_DIR. Off-site, encrypted copies are added with the media storage work
# (docs/standards/docker-and-deployment.md). Run from the deploy directory.
set -euo pipefail

compose=(docker compose --env-file .env -f docker-compose.prod.yml)
dir="${BACKUP_DIR:-backups}"
mkdir -p "$dir"
chmod 700 "$dir"

if [ -z "$("${compose[@]}" ps -q postgres 2>/dev/null)" ]; then
  echo "No database running yet: nothing to back up."
  exit 0
fi

val() { grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
file="$dir/$(val POSTGRES_DB)-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
umask 177
"${compose[@]}" exec -T postgres pg_dump -U "$(val POSTGRES_USER)" -d "$(val POSTGRES_DB)" --no-owner | gzip -9 > "$file"
echo "Backed up to $file ($(du -h "$file" | cut -f1))"
find "$dir" -name '*.sql.gz' -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
