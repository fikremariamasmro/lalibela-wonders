#!/usr/bin/env bash
# OWASP ZAP baseline (passive) scan of the running stack: it spiders each app and reports what the responses give
# away, without attacking anything. Fails on any warning not accepted, with its reason, in scripts/zap/rules.tsv.
# Reports land in zap-reports/ (git-ignored). Adapted from BranaPay.
#   pnpm zap:baseline                                    # the local docker compose stack
#   WEB_URL=https://staging... ADMIN_URL=... API_URL=... pnpm zap:baseline
set -euo pipefail
cd "$(dirname "$0")/.."

WEB_URL=${WEB_URL:-http://localhost:7203/en}
ADMIN_URL=${ADMIN_URL:-http://localhost:7206/en/sign-in}
API_URL=${API_URL:-http://localhost:7202/api/v1/public/catalog/tours?locale=en}
mkdir -p zap-reports
chmod 777 zap-reports

status=0
for target in "web $WEB_URL" "admin $ADMIN_URL" "api $API_URL"; do
  set -- $target
  echo "== $1: $2"
  docker run --rm --network host -v "$PWD/zap-reports:/zap/wrk:rw" -v "$PWD/scripts/zap:/zap/rules:ro" \
    ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t "$2" -c /zap/rules/rules.tsv -m 2 \
    -r "$1.html" -J "$1.json" || status=$?
  # zap-baseline.py exits 1 on a FAIL rule, 2 on a warning, 3 when the scan itself broke.
done
exit $status
