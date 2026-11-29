# 0009 Docker Compose on a VPS behind nginx, deployed by a self-hosted runner

**Status:** Accepted, 2026-11-29 (decided with the product owner)

## Context
BranaPay runs on a VPS with Docker Compose behind nginx, deployed by GitHub Actions through a
self-hosted runner per environment, images from GHCR. Running the same way means one set of
operational skills and scripts.

## Decision
- CI builds each image once per commit (`api`, `worker`, `web`, `shop`, `media`, `admin`) and pushes it to GHCR
  as `sha-<commit>` plus the branch name (and `latest` on `master`). Images carry no
  environment settings.
- `deploy.yml` runs on the environment's self-hosted runner: syncs `docker-compose.prod.yml` and
  `scripts/deploy/*`, writes `.env` from the environment's `ENV_FILE` secret, validates required
  keys, checks host ports, pulls images, runs the EF migration bundle, starts the stack, waits for
  health checks. A failed health check rolls back to the previous tag.
- Production waits for approval on the GitHub `production` environment. Rollback is "Run
  workflow" with an older `sha-` tag.
- All container ports bind to `127.0.0.1`; nginx terminates TLS and routes apex → web,
  `shop.` → shop, `media.` → media, `admin.` → admin, `api.` → API, and `www.` → apex (301).
  Cloudflare in front.
- Postgres 17 runs in the stack with a named volume, reachable only from the host; nightly
  encrypted `pg_dump` off-site (30 days) and a quarterly restore test. Managed Postgres is an
  option if the budget allows.
- **Servers:** the same test and production servers as BranaPay, each running this stack as its own compose project with its own `DEPLOY_DIR`, `.env` and host port range (`65xx`), and its own nginx sites. Each server's self-hosted runner is registered for this repository too (an organization-level runner, or a second runner per server), labelled `test` or `production` as in BranaPay. Deploys of the two products never share a directory or a compose project name.

## Consequences
- Same scripts as BranaPay (`deploy.sh`, `backup.sh`, `restore.sh`, `server-check.sh`, `nginx-sites.sh`), adapted.
- No vendor lock-in; moving to a container platform later means swapping `deploy.yml` only.
