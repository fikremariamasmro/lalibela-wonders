#!/usr/bin/env bash
# Proves a backup can be restored, without touching the running database: restores it into a throwaway PostgreSQL
# container, checks the tables people rely on have rows, and checks the key ring unpacks. Run quarterly (and after
# any change to backups) and note the result in docs/releases/ (docs/standards/docker-and-deployment.md#backups).
#   bash scripts/deploy/restore-test.sh backups/20261202T020000Z
set -euo pipefail
dir="${1:?Give a backup folder, for example backups/20261202T020000Z}"
[ -f "$dir/database.dump" ] || { echo "No database.dump in $dir"; exit 1; }
name="lw-restore-test-$$"
trap 'docker rm -f "$name" > /dev/null 2>&1 || true' EXIT

docker run -d --name "$name" -e POSTGRES_PASSWORD=restore-test -e POSTGRES_DB=restored postgres:17-alpine > /dev/null
# The image sets the database up, restarts, and only then is ready for good.
for _ in $(seq 1 60); do
  docker logs "$name" 2>&1 | grep -q "PostgreSQL init process complete" && docker exec "$name" pg_isready -U postgres -d restored > /dev/null 2>&1 && break
  sleep 1
done
started=$(date +%s)
docker exec -i "$name" pg_restore -U postgres -d restored --no-owner --exit-on-error < "$dir/database.dump"
echo "Restored in $(( $(date +%s) - started )) s."

count() { docker exec "$name" psql -U postgres -d restored -tAc "select count(*) from $1" 2>/dev/null || echo "missing"; }
printf '%-28s %s\n' "table" "rows"
for t in identity.users catalog.tours catalog.destinations catalog.festivals content.pages bookings.bookings payments.payments media.assets; do
  printf '%-28s %s\n' "$t" "$(count "$t")"
done
users=$(count identity.users)
[ "$users" != "missing" ] && [ "$users" -gt 0 ] || { echo "FAILED: no staff accounts in the restored database."; exit 1; }
if [ -f "$dir/dp-keys.tar.gz" ]; then
  keys=$(tar tzf "$dir/dp-keys.tar.gz" | grep -c '\.xml$' || true)
  echo "Key ring: $keys key(s)."
  [ "$keys" -gt 0 ] || { echo "FAILED: the key ring has no keys."; exit 1; }
else
  echo "WARNING: this backup has no key ring (dp-keys.tar.gz)."
fi
echo "Restore test passed: $dir"
