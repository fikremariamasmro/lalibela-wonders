#!/usr/bin/env bash
# Deploys one release: scripts/deploy/deploy.sh <image tag>, e.g. sha-<commit>. Run from the deploy
# directory, with .env and docker-compose.prod.yml in place and signed in to ghcr.io. Backs up,
# pulls, migrates, starts, waits until every service is healthy and runs the smoke checks. If the
# new release isn't healthy, the previous one is started again. Deploying an earlier tag by hand is
# the rollback; a migration can't be undone that way (restore a backup instead), which is why every
# migration stays compatible with the previous release.
set -euo pipefail

export IMAGE_TAG="${1:?Usage: deploy.sh <image tag>}"
compose=(docker compose --env-file .env -f docker-compose.prod.yml)
apps=(api worker web shop media admin)
previous="$(cat .image-tag 2>/dev/null || true)"

pull() {
  for image in migrator "${apps[@]}"; do
    for attempt in $(seq 1 "${PULL_ATTEMPTS:-4}"); do
      "${compose[@]}" --profile migrate pull --quiet "$image" && break
      [ "$attempt" -lt "${PULL_ATTEMPTS:-4}" ] || { echo "Couldn't pull $image."; exit 1; }
      echo "Pulling $image failed (attempt $attempt); trying again in 15 seconds."
      sleep 15
    done
    echo "$image: pulled"
  done
}

healthy() {
  local deadline=$((SECONDS + 300))
  for service in postgres "${apps[@]}"; do
    while :; do
      id="$("${compose[@]}" ps -q "$service")"
      state="$([ -n "$id" ] && docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" || echo missing)"
      [ "$state" = healthy ] && { echo "$service: healthy"; break; }
      if [ $SECONDS -ge $deadline ] || [ "$state" = unhealthy ] || [ "$state" = exited ] || [ "$state" = missing ]; then
        echo "$service is $state."
        "${compose[@]}" logs --tail=150 "$service" || true
        return 1
      fi
      sleep 5
    done
  done
}

echo "== Deploying $IMAGE_TAG (previous: ${previous:-none})"
[ "${SKIP_PULL:-}" = 1 ] || pull

echo "== Backup"
bash scripts/deploy/backup.sh

echo "== Database"
"${compose[@]}" up -d postgres
"${compose[@]}" --profile migrate run --rm migrator

echo "== Services"
"${compose[@]}" up -d --remove-orphans "${apps[@]}"

if ! healthy || ! bash scripts/smoke/run-all.sh; then
  if [ -n "$previous" ] && [ "$previous" != "$IMAGE_TAG" ]; then
    echo "== $IMAGE_TAG isn't healthy: starting $previous again"
    IMAGE_TAG="$previous" "${compose[@]}" up -d --remove-orphans "${apps[@]}"
    IMAGE_TAG="$previous" healthy || true
  fi
  exit 1
fi

echo "$IMAGE_TAG" > .image-tag
docker image prune -f >/dev/null
echo "== $IMAGE_TAG is live"
