#!/usr/bin/env bash
# Sends every address in the public sites' sitemaps to IndexNow once, at launch (docs/standards/seo-and-ai.md#index-control).
# After that the worker sends only what is new or changed. Run from the production deploy directory (reads .env):
#   bash scripts/seo/indexnow-submit.sh
# Check first that https://<each site>/indexnow-key.txt shows the key, or the engines reject the request.
set -euo pipefail

env_val() { { grep -E "^$1=" "${ENV_FILE:-.env}" 2>/dev/null || true; } | tail -n 1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }
key="$(env_val INDEXNOW_KEY)"
[ -n "$key" ] || { echo "INDEXNOW_KEY is empty in ${ENV_FILE:-.env}" >&2; exit 1; }
command -v jq >/dev/null || { echo "jq is needed (apt install jq)" >&2; exit 1; }

for name in WEB_PUBLIC_URL SHOP_PUBLIC_URL MEDIA_PUBLIC_URL; do
  site="$(env_val "$name")"; [ -n "$site" ] || continue
  host="${site#https://}"; host="${host%%/*}"
  urls="$(curl -fsS --max-time 30 "$site/sitemap.xml" | grep -oE '<loc>[^<]+</loc>' | sed -E 's#</?loc>##g' | head -n 10000)"
  count="$(printf '%s\n' "$urls" | grep -c . || true)"
  [ "$count" -gt 0 ] || { echo "skip $host: no addresses in its sitemap"; continue; }
  body="$(printf '%s\n' "$urls" | jq -R . | jq -s --arg host "$host" --arg key "$key" \
    '{host: $host, key: $key, keyLocation: ("https://" + $host + "/indexnow-key.txt"), urlList: .}')"
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -H 'Content-Type: application/json; charset=utf-8' \
    --data "$body" https://api.indexnow.org/indexnow || echo 000)"
  echo "$host: $count addresses, IndexNow answered $code (200 or 202 = accepted)"
done
