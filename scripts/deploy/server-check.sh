#!/usr/bin/env bash
# Tells Telegram when the disk or memory runs short, one of this app's containers stops or turns unhealthy, a public
# address stops answering, or a certificate is close to expiring; and again when that is over. Only changes are sent: a problem that lasts is one message, not one a run.
# Run from the deploy directory, from cron:
#   */15 * * * * cd /home/<user>/lalibela-wonders-prod && bash scripts/deploy/server-check.sh >> backups/server-check.log 2>&1
#
# Reads TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID and BACKUP_HOST from backup.env (as offsite-backup.sh does), and there
# optionally DISK_WARN_PERCENT (default 85), MEMORY_WARN_PERCENT (default 90) and, on test, PREVIEW_AUTH=name:password
# for the public sites' password (nginx-sites.sh --basic-auth).
set -euo pipefail

# Read KEY=value lines without running them as shell, so a value can't execute anything.
setting() { [ -f backup.env ] && sed -n "s/^$1=//p" backup.env | tail -1 || true; }
bot="$(setting TELEGRAM_BOT_TOKEN)"
chat="$(setting TELEGRAM_CHAT_ID)"
host="$(setting BACKUP_HOST)"; host="${host:-$(hostname -s)}"
disk_limit="$(setting DISK_WARN_PERCENT)"; disk_limit="${disk_limit:-85}"
memory_limit="$(setting MEMORY_WARN_PERCENT)"; memory_limit="${memory_limit:-90}"
preview_auth="$(setting PREVIEW_AUTH)"
state="backups/.server-check"
mkdir -p backups

notify() {
  [ -n "$bot" ] && [ -n "$chat" ] || return 0
  # The token is in the URL, so curl keeps it out of the log: nothing is echoed.
  # Telegram is sometimes unreachable from the server for minutes at a time: keep trying for about six minutes.
  curl -fsS --connect-timeout 15 -m 30 --retry 6 --retry-delay 30 --retry-all-errors -o /dev/null \
    "https://api.telegram.org/bot${bot}/sendMessage" \
    --data-urlencode "chat_id=${chat}" --data-urlencode "text=$1" || echo "Couldn't reach Telegram."
}

# Each problem is "key<TAB>what is wrong"; the key says which problem it is, the text how bad it is right now.
problems=""
add() { problems+="$1"$'\t'"$2"$'\n'; }

used="$(df -P . | awk 'NR==2 {print $5}' | tr -d '%')"
if [ "$used" -ge "$disk_limit" ]; then
  add disk "disk ${used}% used, $(df -P --block-size=1G . | awk 'NR==2 {print $4}') GB free: clean up (docker system df, the backups folder)"
fi

# In use = total less what the kernel can hand out (free memory plus caches it can drop).
memory="$(free | awk '/^Mem:/ {printf "%d", ($2 - $7) * 100 / $2}')"
if [ "$memory" -ge "$memory_limit" ]; then
  add memory "memory ${memory}% in use: see docker stats"
fi

if ! docker info > /dev/null 2>&1; then
  add docker "Docker isn't answering, so no container can run"
else
  while read -r name status health; do
    [ -n "$name" ] || continue
    if [ "$status" != "running" ]; then add "container:$name" "${name} is ${status}"
    elif [ "$health" = "unhealthy" ]; then add "container:$name" "${name} is unhealthy"
    fi
  done < <(docker compose --env-file .env -f "${COMPOSE_FILE_PATH:-docker-compose.prod.yml}" ps --all --format '{{.Name}} {{.State}} {{.Health}}' 2>/dev/null)
fi

# Uptime: each public address the way a visitor or the team reaches it (docs/standards/observability.md).
env_val() { { grep -E "^$1=" .env 2>/dev/null || true; } | tail -n 1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
web="$(env_val WEB_PUBLIC_URL)"; shop="$(env_val SHOP_PUBLIC_URL)"; media="$(env_val MEDIA_PUBLIC_URL)"
admin="$(env_val ADMIN_PUBLIC_URL)"; files="$(env_val STORAGE_PUBLIC_BASE_URL)"
check_url() {
  local key="$1" url="$2" code
  [ -n "$url" ] || return 0
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -L ${preview_auth:+-u "$preview_auth"} "$url" || true)"; code="${code:-000}"
  case "$code" in 2*|3*) ;; *) add "url:$key" "${url} answers ${code}";; esac
}
check_url web "${web:+$web/en}"
check_url tours "${web:+$web/en/tours}"
check_url shop "${shop:+$shop/en}"
check_url media "${media:+$media/en}"
check_url admin "${admin:+$admin/en/sign-in}"
check_url files "${files:+$files/health}"

# Certificates: a warning two weeks before one expires (renewal should have happened a month before).
cert_days="$(setting CERT_WARN_DAYS)"; cert_days="${cert_days:-14}"
for url in "$web" "$shop" "$media" "$admin" "$files"; do
  case "$url" in https://*) ;; *) continue;; esac
  host_name="${url#https://}"; host_name="${host_name%%/*}"
  end="$(echo | openssl s_client -servername "$host_name" -connect "$host_name:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)"
  if [ -z "$end" ]; then add "cert:$host_name" "${host_name}: no certificate could be read"; continue; fi
  left=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
  [ "$left" -lt "$cert_days" ] && add "cert:$host_name" "${host_name}: certificate expires in ${left} days"
done

export LC_ALL=C
now_keys="$(printf '%s' "$problems" | cut -f1 | sort -u)"
before_keys="$( { [ -f "$state" ] && cat "$state"; } | sort -u || true)"
started="$(comm -13 <(printf '%s\n' "$before_keys") <(printf '%s\n' "$now_keys") | sed '/^$/d')"
ended="$(comm -23 <(printf '%s\n' "$before_keys") <(printf '%s\n' "$now_keys") | sed '/^$/d')"

if [ -n "$started" ]; then
  text="$(awk -F'\t' 'NR == FNR { wanted[$1]; next } $1 in wanted { print "• " $2 }' <(printf '%s\n' "$started") <(printf '%s' "$problems"))"
  echo "$(date -u +%FT%TZ) problem: ${text//$'\n'/; }"
  notify "⚠️ Lalibela Wonders server ${host}:"$'\n'"${text}"
fi
if [ -n "$ended" ]; then
  echo "$(date -u +%FT%TZ) fine again: ${ended//$'\n'/, }"
  notify "✅ Lalibela Wonders server ${host}: fine again: $(printf '%s\n' "$ended" | sed 's/^container://' | paste -sd, - | sed 's/,/, /g')."
fi

printf '%s\n' "$now_keys" | sed '/^$/d' > "$state"

# A ping to an outside check (healthchecks.io or similar) every run: when the pings stop, it alerts, which covers
# this server itself being down. Optional: SERVER_CHECK_URL in backup.env.
ping="$(setting SERVER_CHECK_URL)"
[ -n "$ping" ] && curl -fsS -m 20 -o /dev/null "${ping}$([ -n "$now_keys" ] && echo /fail)" || true
