#!/usr/bin/env bash
# The daily backup: backup.sh, a check that the dump can be read back, a copy to an rclone remote off this server, and
# a message to Telegram saying whether it worked. A backup on the same disk doesn't survive the disk.
# Run from the deploy directory, from cron:
#   30 2 * * * cd /home/<user>/lalibela-wonders-prod && bash scripts/deploy/offsite-backup.sh >> backups/offsite.log 2>&1
#
# Settings live in backup.env next to .env (mode 600), as KEY=value lines:
#   BACKUP_REMOTE=lw-offsite:      an rclone remote; make it a "crypt" remote so backups leave encrypted
#   BACKUP_REMOTE_KEEP_DAYS=30           daily copies older than this are removed from the remote
#   BACKUP_MONTHLY_KEEP_DAYS=400         the first backup of each month is also kept this long, under <host>-monthly
#   BACKUP_HOST=lalibela-wonders-prod            the remote folder for this environment (default: this server's name)
#   TELEGRAM_BOT_TOKEN=...               optional: where to report (a bot's token and the chat it writes to)
#   TELEGRAM_CHAT_ID=...
#   HEALTHCHECK_URL=https://hc-ping.com/<uuid>   optional: pinged after every good backup; it alerts you when the
#                                                pings stop, which covers the server itself being down
set -euo pipefail

# Read KEY=value lines without running them as shell, so a value can't execute anything.
setting() { [ -f backup.env ] && sed -n "s/^$1=//p" backup.env | tail -1 || true; }
# An encrypted remote has no checksums to compare directly; cryptcheck compares them through the encryption.
verify() {
  if rclone listremotes --long | grep -q "^${remote%%:*}:[[:space:]]*crypt"; then rclone cryptcheck "$1" "$2" --one-way
  else rclone check "$1" "$2" --one-way; fi
}
remote="$(setting BACKUP_REMOTE)"
keep_days="$(setting BACKUP_REMOTE_KEEP_DAYS)"; keep_days="${keep_days:-30}"
monthly_days="$(setting BACKUP_MONTHLY_KEEP_DAYS)"; monthly_days="${monthly_days:-400}"
host="$(setting BACKUP_HOST)"; host="${host:-$(hostname -s)}"
bot="$(setting TELEGRAM_BOT_TOKEN)"
chat="$(setting TELEGRAM_CHAT_ID)"
healthcheck="$(setting HEALTHCHECK_URL)"
step="starting"

notify() {
  [ -n "$bot" ] && [ -n "$chat" ] || return 0
  # The token is in the URL, so curl keeps it out of the log: nothing is echoed.
  # Telegram is sometimes unreachable from the server for minutes at a time: keep trying for about six minutes.
  curl -fsS --connect-timeout 15 -m 30 --retry 6 --retry-delay 30 --retry-all-errors -o /dev/null \
    "https://api.telegram.org/bot${bot}/sendMessage" \
    --data-urlencode "chat_id=${chat}" --data-urlencode "text=$1" || echo "Couldn't reach Telegram."
}
ping_health() { [ -n "$healthcheck" ] && curl -fsS -m 20 -o /dev/null "${healthcheck}$1" || true; }
failed() {
  notify "❌ Lalibela Wonders backup FAILED on ${host} while ${step}. See backups/offsite.log."
  ping_health "/fail"
}
trap failed ERR

echo "== $(date -u +%FT%TZ) backup"
step="backing up the database and keys"
out="$(bash scripts/deploy/backup.sh)"
echo "$out"
dir="$(printf '%s\n' "$out" | sed -n 's/^Backup done: //p')"
[ -n "$dir" ] && [ -d "$dir" ] || { echo "No backup was made."; false; }
size="$(du -sh "$dir" | cut -f1)"

# A dump pg_restore can't list is no backup: catch it here rather than on the day it's needed.
step="checking the dump can be read back"
docker compose --env-file .env -f "${COMPOSE_FILE_PATH:-docker-compose.prod.yml}" exec -T postgres pg_restore --list < "$dir/database.dump" > /dev/null
tar tzf "$dir/dp-keys.tar.gz" > /dev/null

if [ -z "$remote" ]; then
  echo "No BACKUP_REMOTE in backup.env: the backup stays on this server only."
  notify "⚠️ Lalibela Wonders backup on ${host}: ${dir} (${size}) kept on the server only; no off-site copy is set up."
  ping_health ""
  exit 0
fi

name="$(basename "$dir")"
target="${remote%/}/${host}/${name}"
step="copying to ${remote}"
rclone copy "$dir" "$target" --immutable --retries 3
step="checking the off-site copy"
verify "$dir" "$target"

# The pictures' mirror: only new files go up, and nothing is ever removed off-site.
if [ -d "${BACKUP_DIR:-backups}/files" ]; then
  step="copying the pictures"
  rclone copy "${BACKUP_DIR:-backups}/files" "${remote%/}/${host}-files" --immutable --retries 3
fi

# The first backup of each month is kept for a year besides the dailies.
monthly="${remote%/}/${host}-monthly"
month="${name:0:6}"
if ! rclone lsf "$monthly" --dirs-only 2>/dev/null | grep -q "^${month}"; then
  step="keeping this month's copy"
  rclone copy "$dir" "${monthly}/${name}" --immutable --retries 3
  echo "Kept as this month's copy: ${monthly}/${name}"
fi

step="removing old off-site backups"
rclone delete "${remote%/}/${host}" --min-age "${keep_days}d"
rclone rmdirs "${remote%/}/${host}" --leave-root
rclone delete "$monthly" --min-age "${monthly_days}d" 2>/dev/null || true
rclone rmdirs "$monthly" --leave-root 2>/dev/null || true

echo "Copied to ${target}"
ping_health ""
# The disk too: a full disk stops deploys and the database, so it is reported every night, with a warning past 85%.
used="$(df -P . | awk 'NR==2 {print $5}' | tr -d '%')"
disk="disk ${used}% used, $(df -P --block-size=1G . | awk 'NR==2 {print $4}') GB free"
[ "$used" -ge "${DISK_WARN_PERCENT:-85}" ] && disk="⚠️ ${disk}: clean up (docker system df, the backups folder)"
notify "✅ Lalibela Wonders backup OK on ${host}: ${name} (${size}), checked and copied off-site; dailies kept ${keep_days} days, monthlies ${monthly_days}. ${disk}."
