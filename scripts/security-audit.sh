#!/usr/bin/env bash
# Fails when any .NET dependency, or any npm package that ships to production, direct or
# transitive, has a known moderate or worse advisory. Advisories in build-only tools are listed but
# don't fail. CI runs it on every change (docs/standards/security.md).
set -euo pipefail
cd "$(dirname "$0")/.."

status=0

echo "== .NET packages"
report=$(dotnet list api/LalibelaWonders.slnx package --vulnerable --include-transitive 2>&1)
if grep -qE "has the following vulnerable packages" <<<"$report"; then
  grep -E "has the following vulnerable packages|^\s+>" <<<"$report"
  status=1
else
  echo "No known vulnerabilities."
fi

echo "== npm packages shipped to production"
if ! pnpm audit --prod --audit-level moderate; then status=1; fi

echo "== npm build-only tools (reported, not failing)"
pnpm audit --dev --audit-level moderate || true

exit $status
