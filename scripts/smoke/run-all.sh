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
  local name="$1" url="$2" expect="${3:-200}"
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$url" || echo 000)"
  if [ "$code" = "$expect" ]; then echo "ok   $name ($code)"; else echo "FAIL $name: $url answered $code, expected $expect"; failed=1; fi
}

check "API readiness" "http://$host:$(val API_PORT)/health/ready"
check "API meta" "http://$host:$(val API_PORT)/api/v1/meta"
check "worker readiness" "http://$host:$(val WORKER_PORT)/health/ready"
for app in WEB SHOP MEDIA ADMIN; do
  check "${app,,} health" "http://$host:$(val ${app}_PORT)/health"
  check "${app,,} page" "http://$host:$(val ${app}_PORT)/en"
done

exit $failed
