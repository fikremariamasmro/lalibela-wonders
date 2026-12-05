#!/usr/bin/env bash
# The security headers every app must send (docs/standards/security.md): a CSP that forbids framing, nosniff, a
# referrer policy, no framing, and no server banner. A web page also needs a permissions policy and HSTS. Run locally
# (defaults: the docker compose ports) or against an environment by giving its addresses:
#   WEB_URL=https://... SHOP_URL=... MEDIA_URL=... ADMIN_URL=... API_URL=... bash scripts/smoke/headers.sh
# Test's public sites ask for a password (nginx-sites.sh --basic-auth): give it as PREVIEW_AUTH=name:password.
set -uo pipefail

WEB_URL=${WEB_URL:-http://localhost:7203}
SHOP_URL=${SHOP_URL:-http://localhost:7204}
MEDIA_URL=${MEDIA_URL:-http://localhost:7205}
ADMIN_URL=${ADMIN_URL:-http://localhost:7206}
API_URL=${API_URL:-http://localhost:7202}
failed=0

has() {  # name, headers, header (lower case), pattern the value must match
  local value
  value="$(printf '%s\n' "$2" | tr -d '\r' | grep -i "^$3:" | head -1 | cut -d: -f2- | sed 's/^ *//')"
  if [ -z "$value" ]; then echo "FAIL $1: no $3"; failed=1
  elif ! grep -qiE "$4" <<<"$value"; then echo "FAIL $1: $3 is '$value'"; failed=1; fi
}
lacks() {
  if printf '%s\n' "$2" | grep -qi "^$3:"; then echo "FAIL $1: sends $3 ($(printf '%s\n' "$2" | grep -i "^$3:" | tr -d '\r'))"; failed=1; fi
}
page() {
  local name="$1" url="$2" headers before=$failed
  headers="$(curl -sS -D - -o /dev/null --max-time 15 ${PREVIEW_AUTH:+-u "$PREVIEW_AUTH"} "$url")" || { echo "FAIL $name: $url didn't answer"; failed=1; return; }
  has "$name" "$headers" content-security-policy "frame-ancestors 'none'"
  has "$name" "$headers" content-security-policy "object-src 'none'"
  has "$name" "$headers" x-content-type-options "^nosniff$"
  has "$name" "$headers" referrer-policy "strict-origin-when-cross-origin|no-referrer"
  has "$name" "$headers" x-frame-options "^DENY$"
  has "$name" "$headers" permissions-policy "camera=\(\)"
  has "$name" "$headers" strict-transport-security "max-age=[0-9]{7,}"
  lacks "$name" "$headers" x-powered-by
  lacks "$name" "$headers" server
  if [ "$failed" = "$before" ]; then echo "ok   $name"; fi
}

page "tours site" "$WEB_URL/en"
page "tours page" "$WEB_URL/en/tours"
page "shop" "$SHOP_URL/en"
page "media" "$MEDIA_URL/en"
page "admin sign-in" "$ADMIN_URL/en/sign-in"

api="$(curl -sS -D - -o /dev/null --max-time 15 "$API_URL/api/v1/public/catalog/tours?locale=en")" || { echo "FAIL API didn't answer"; exit 1; }
has "API" "$api" content-security-policy "default-src 'none'"
has "API" "$api" x-content-type-options "^nosniff$"
has "API" "$api" cache-control "no-store|max-age"
lacks "API" "$api" server
lacks "API" "$api" x-powered-by
if [ "$failed" = 0 ]; then echo "ok   API"; fi
exit $failed
