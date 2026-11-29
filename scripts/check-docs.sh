#!/usr/bin/env bash
# Docs change with code (docs/README.md): a change under api/src/LalibelaWonders.Modules.<Name>/
# must also change docs/modules/<name>/. Usage: check-docs.sh <base> <head>.
set -euo pipefail
base="${1:?base ref}"; head="${2:-HEAD}"
changed="$(git diff --name-only "$base...$head")"

status=0
for module in $(grep -oE '^api/src/LalibelaWonders\.Modules\.[A-Za-z]+/' <<<"$changed" | sed -E 's#api/src/LalibelaWonders\.Modules\.([A-Za-z]+)/#\1#' | sort -u); do
  code="$(tr '[:upper:]' '[:lower:]' <<<"$module")"
  if [ ! -d "docs/modules/$code" ]; then
    echo "::error::LalibelaWonders.Modules.$module has no docs/modules/$code/. Write its docs from docs/modules/_module-template first."
    status=1
  elif ! grep -q "^docs/modules/$code/" <<<"$changed"; then
    echo "::error::LalibelaWonders.Modules.$module changed but docs/modules/$code/ didn't. Update its docs and changelog.md in the same pull request."
    status=1
  else
    echo "$module: docs updated."
  fi
done
[ $status -eq 0 ] && echo "Docs are in step with the code."
exit $status
