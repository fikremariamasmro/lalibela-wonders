# Docker and Deployment Standard

## Images (built once per commit by CI)

| Image | File | Notes |
|---|---|---|
| `api` | `Dockerfile.api` | .NET 10 SDK Alpine build → `aspnet:10.0-alpine` runtime; restore with csproj-only layer + NuGet cache mount; publish `-r linux-musl-x64`; `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1`; non-root `app`; `HEALTHCHECK /health`; writes `git-sha.txt` |
| `worker` | `Dockerfile.worker` | Same build stages as `api`, different entry point and health port |
| `web`, `shop`, `media`, `admin` | `Dockerfile.web` (`--build-arg APP=web|shop|media|admin`) | `deps` stage runs `pnpm fetch` from the lockfile only (shared by all four apps); pnpm store and `.next/cache` as cache mounts; `output: "standalone"` + `outputFileTracingRoot` at repo root; runtime copies only `standalone`, `static`, `public`; non-root; `HEALTHCHECK /health` |
| `migrator` | `Dockerfile.api` target `migrator` | EF Core migration bundle (`dotnet ef migrations bundle`), run once before the new API starts |

Rules:
- Base images pinned by version (Dependabot `docker` ecosystem updates them weekly).
- `.dockerignore` excludes `.git`, `node_modules`, `.next`, `bin`, `obj`, `.env*`, test output, `docs`.
- Images contain no environment settings; everything comes from `.env` at run time, except
  `NEXT_PUBLIC_*` values that must be baked at build time (kept to the public app URLs from `site-config`).
- Every image is scanned with Trivy in CI (its pinned Docker image, not the GitHub action) before it is pushed; high or
  critical findings with a fix fail the build.
- The NuGet cache mount is `sharing=locked`: the API and worker images restore in parallel and would otherwise collide.

## Local development (`docker-compose.yml`)
Postgres 17, Mailpit (local mailbox, UI on 7225), API (applies migrations as it starts), worker,
web, shop, media, admin; data in named volumes. Ports, hosts and per-environment differences: [Environments](environments.md).
`pnpm dev` and `dotnet watch` can run outside Docker against the same Postgres.
`.env.example` documents every key with a safe development default.

## Production (`docker-compose.prod.yml`)
- Images from `ghcr.io/brana-software-solution/lalibela-wonders/<image>:${IMAGE_TAG}` (CI pushes them; `deploy.yml` sets the path from the repository).
- All ports bound to `${BIND_ADDRESS:-127.0.0.1}`; port range `68xx` to stay clear of other stacks ([Environments](environments.md#hosts-and-ports)).
- `restart: always`, healthchecks, `depends_on: condition: service_healthy`.
- Postgres on a named volume; Data Protection keys and the pictures (`files`, mounted at `/app/files`) on named volumes
  owned by `app`, shared by the API and the worker.
- nginx (`scripts/deploy/nginx-sites.sh`, `lalibela-proxy.conf`) terminates TLS and routes the five hosts per
  environment (tours site, `portal`, `shop`, `media`, `files`); the `www.` → apex redirect lives there.
- **The API has no public host.** The apps' servers call it inside Docker (`http://api:8080`) and the portal passes
  staff requests on. It is published on `127.0.0.1:6802` only, for the smoke checks and an SSH tunnel.
- **Pictures are kept on the server** (BranaPay's way: our own server, no storage provider). The API serves them on the
  files host through its second port, `127.0.0.1:6808`; there it answers `/v/…` (and `/health`, `/robots.txt`) only,
  and `/v/…` answers on no other host ([ADR 0014](../architecture/decisions/0014-images-and-object-storage.md)).
- Runs on BranaPay's test and production servers as its own compose project (`lalibela-wonders-test`, `lalibela-wonders`), own `DEPLOY_DIR`, own `.env`, own ports; `deploy.sh` checks the ports are not taken by the other stack.

## One-time setup (per environment)
Repository: `brana-software-solution/lalibela-wonders`, on BranaPay's servers ([ADR 0009](../architecture/decisions/0009-hosting-and-deployment.md)).

**GitHub**
1. Create the repository in the `brana-software-solution` organisation (private), push `dev`, then
   `staging` and `master` from it. Protect `master` and `staging` as BranaPay does.
2. Settings → Environments: `test` and `production` (production with required reviewers). In each:
   variable `DEPLOY_DIR` (`/srv/lalibela-wonders-test`, `/srv/lalibela-wonders`) and secret
   `ENV_FILE`: the filled-in `.env.production.example` (with `LW_ENVIRONMENT=test` or `production`,
   its own passwords, `JWT_SIGNING_KEY`, `REVALIDATE_SECRET`, Zoho password and `STORAGE_PUBLIC_BASE_URL`).
3. Packages: after the first CI run, check the images in ghcr.io are linked to the repository, so
   the deploy job's token can pull them.

**Each server** (BranaPay's test server for `test`, its production server for `production`)
1. Register a self-hosted runner for this repository (Settings → Actions → Runners), as a user
   with Docker access, in its own folder beside BranaPay's, with the label `test` or `production`.
   Run it as a service (`./svc.sh install`).
2. Create `DEPLOY_DIR`, owned by the runner's user.
3. DNS (NameSilo): the hosts ([Environments](environments.md#hosts-and-ports)) as `A` records to the server;
   certificates with certbot over HTTP, one for all (`--cert-name`).
4. nginx: `bash scripts/deploy/nginx-sites.sh --domain lalibelawonderstours.com --suffix -test --ports 68 --cert-name lw-test --basic-auth /etc/nginx/lalibela-test.htpasswd > /etc/nginx/conf.d/lalibela-wonders-test.conf`
   (production: no `--suffix` and no `--basic-auth`, with `--www --cert-name lw-prod`), install `lalibela-proxy.conf` as
   `/etc/nginx/lalibela-proxy.conf`, then `nginx -t && systemctl reload nginx`. The sites refuse `/api/revalidate` from
   outside, allow 22 MB bodies on `portal` (image uploads), and `files` only reads.

Then `git push origin dev:staging` deploys test.

## Deploy (`scripts/deploy/deploy.sh`, run by `deploy.yml`)
1. Pull the six images for `IMAGE_TAG`.
2. Run the migration bundle; stop on failure.
3. `docker compose up -d` the new version; wait for all healthchecks.
4. Run smoke checks (`scripts/smoke/run-all.sh`: each public host's home, a tour, a product, enquiry with the Turnstile test key, admin login page).
5. On failure, redeploy the previous tag and alert.

Migrations must be backward-compatible with the previous app version (expand, then contract in a later release) so a rollback is always safe.

## Pictures on the server (once per environment)
[ADR 0014](../architecture/decisions/0014-images-and-object-storage.md). Nothing to create by hand: the `files` volume
appears with the first deploy. Set `STORAGE_PUBLIC_BASE_URL` to the files host (`https://files-test.…`,
`https://files.…`). After the first deploy, upload one picture in the portal and open its 640 px WebP on the files host.

## Reaching the API (content imports)
The import scripts (`scripts/import-*`) need the API, which has no public host. Open a tunnel first, a different local
port per environment so each keeps its own import manifest (`manifests/<api host>.json`):
```sh
ssh -N -L 16802:127.0.0.1:6802 <user>@<test server>        # then --api http://localhost:16802
ssh -N -L 26802:127.0.0.1:6802 <user>@<production server>  # then --api http://localhost:26802
```

## Operations scripts
All in `scripts/deploy/`, run from the deploy directory (where `.env` and `docker-compose.prod.yml` are).

| Script | What | When |
|---|---|---|
| `deploy.sh` | Pull, back up, migrate, start, check health, roll back on failure | Every deploy (CI) |
| `backup.sh` | `backups/<time>/`: `database.dump` (pg_dump custom format) and `dp-keys.tar.gz` (the data-protection key ring); keeps 14 days. The pictures: one mirror, `backups/files/`, where only new pictures are copied | Before every deploy, and nightly through `offsite-backup.sh` |
| `offsite-backup.sh` | `backup.sh`, checks the dump reads back, copies it and the pictures' mirror (to `<host>-files`, only new ones) to an rclone remote (an encrypted "crypt" remote), keeps 30 dailies and 400 days of monthlies, reports to Telegram | Nightly, cron |
| `restore-test.sh <folder>` | Restores a backup into a throwaway PostgreSQL, counts the rows people rely on, checks the key ring | Quarterly and after any backup change; note the result in `docs/releases/` |
| `restore.sh <folder>` | Puts a backup back: asks for the database name, backs up what is there, stops the apps, restores the database and key ring, puts back any picture missing from the mirror, starts again | Only to recover |
| `server-check.sh` | Disk, memory, containers, each public address (home, tours, shop, media, portal sign-in, files health) and certificate expiry; Telegram on a change only; pings `SERVER_CHECK_URL` so a dead server is noticed too | Every 5 minutes, cron |
| `nginx-sites.sh` | The reverse proxy's sites | When hosts change |

Cron on each server (production; the test server the same with its own folder):
```
30 2 * * *   cd /home/<user>/lalibela-wonders-prod && bash scripts/deploy/offsite-backup.sh >> backups/offsite.log 2>&1
*/5 * * * *  cd /home/<user>/lalibela-wonders-prod && bash scripts/deploy/server-check.sh >> backups/server-check.log 2>&1
```

`backup.env` next to `.env` (mode 600, `KEY=value` lines, read without being run as shell): `BACKUP_REMOTE`
(e.g. `lw-offsite:`), `BACKUP_REMOTE_KEEP_DAYS`, `BACKUP_MONTHLY_KEEP_DAYS`, `BACKUP_HOST`, `TELEGRAM_BOT_TOKEN`,
`TELEGRAM_CHAT_ID` (the same group as BranaPay's alerts or its own), `HEALTHCHECK_URL` (pinged after a good backup),
`SERVER_CHECK_URL` (pinged every check), `DISK_WARN_PERCENT`, `MEMORY_WARN_PERCENT`, `CERT_WARN_DAYS`.

**Backups and restore.** Pictures live on the `files` volume; `backups/files/` mirrors it (nothing is removed from the
mirror, so a deleted picture can still be found there) and goes off-site with the nightly backup. The database holds
which pictures exist. A full recovery is: new server → `deploy.sh` with the same `.env` → `rclone copy` the latest
backup folder and `<host>-files` (into `backups/files`) back → `restore.sh` on the folder.
The restore test was first run on 2 December 2026 against the local stack: 408 KB backup, restored in 1 s, all
tables present, one key in the ring; `restore.sh` round trip brought every app back healthy.

## Environment keys (minimum)
The full list, with defaults, is `.env.example`; differences per environment are in [Environments](environments.md).
`LW_ENVIRONMENT`, `POSTGRES_*`, `JWT_SIGNING_KEY`, `WEB_PUBLIC_URL`, `SHOP_PUBLIC_URL`, `MEDIA_PUBLIC_URL`, `ADMIN_PUBLIC_URL`,
`STORAGE_PUBLIC_BASE_URL` (the files host), `COOKIE_DOMAIN` (production only), `EMAIL_SMTP_*` (Zoho), `EMAIL_FROM_ADDRESS`,
`WEBPUSH_PUBLIC_KEY`, `WEBPUSH_PRIVATE_KEY`, `TURNSTILE_*`, `REVALIDATE_SECRET`, `INDEXNOW_KEY` (production),
`BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`.
`deploy.yml` refuses to deploy if a required key is empty.
