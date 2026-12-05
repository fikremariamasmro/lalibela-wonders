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
  `shop.` → shop, `media.` → media, `portal.` → admin, `files.` → the API's files port, and `www.` → apex (301).
  The API has no public host. (Amended 2026-12-05: no Cloudflare in front; DNS at Zergaw.)
- Postgres 17 runs in the stack with a named volume, reachable only from the host; nightly
  encrypted `pg_dump` off-site (30 days) and a quarterly restore test. Managed Postgres is an
  option if the budget allows.
- **Servers:** the same test and production servers as BranaPay, each running this stack as its own compose project with its own `DEPLOY_DIR`, `.env` and host port range (`68xx`), and its own nginx sites. The repository is `brana-software-solution/lalibela-wonders` (decided 2026-11-30), so it shares BranaPay's organisation, workflow pattern and ghcr.io namespace. Each server gets **a second self-hosted runner registered for this repository** (not an organisation-wide runner, which would let any of the organisation's repositories run jobs on the production server), labelled `test` or `production` as in BranaPay. Deploys of the two products never share a directory or a compose project name.

## Consequences
- Same scripts as BranaPay (`deploy.sh`, `backup.sh`, `restore.sh`, `server-check.sh`, `nginx-sites.sh`), adapted.
- No vendor lock-in; moving to a container platform later means swapping `deploy.yml` only.
