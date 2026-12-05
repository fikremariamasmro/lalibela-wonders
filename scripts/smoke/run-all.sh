#!/usr/bin/env bash
# After every deploy: each service answers on its server port, the API's readiness includes the
# database, and each public app serves a page in English. Run from the deploy directory (reads
# .env), or locally with ENV_FILE=.env.
set -euo pipefail

env_file="${ENV_FILE:-.env}"
val() { grep -E "^$1=" "$env_file" | tail -n 1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/' || true; }
host="${SMOKE_HOST:-127.0.0.1}"
failed=0

check() {
  local name="$1" url="$2" expect="${3:-200}" as="${4:-}"
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 ${as:+-H "Host: $as"} "$url" || echo 000)"
  if [ "$code" = "$expect" ]; then echo "ok   $name ($code)"; else echo "FAIL $name: $url answered $code, expected $expect"; failed=1; fi
}

check "API readiness" "http://$host:$(val API_PORT)/health/ready"
check "API meta" "http://$host:$(val API_PORT)/api/v1/meta"
# The files origin: the API answers pictures (and its health) on the files host, and nothing else there.
files_host="$(val STORAGE_PUBLIC_BASE_URL | sed -E 's#^https?://##; s#/.*$##')"
if [ -n "$files_host" ]; then
  check "files origin" "http://$host:$(val FILES_PORT)/health" 200 "$files_host"
  check "no API on the files host" "http://$host:$(val FILES_PORT)/api/v1/meta" 404 "$files_host"
fi
check "worker readiness" "http://$host:$(val WORKER_PORT)/health/ready"
for app in WEB SHOP MEDIA ADMIN; do
  check "${app,,} health" "http://$host:$(val ${app}_PORT)/health"
done
for app in WEB SHOP MEDIA; do check "${app,,} page" "http://$host:$(val ${app}_PORT)/en"; done
# Signed out, the portal's pages lead to its sign-in page.
check "admin sign-in page" "http://$host:$(val ADMIN_PORT)/en/sign-in"

exit $failed
