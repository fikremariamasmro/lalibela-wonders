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
- Every image is scanned with Trivy in CI; high or critical findings with a fix fail the build.
- The NuGet cache mount is `sharing=locked`: the API and worker images restore in parallel and would otherwise collide.

## Local development (`docker-compose.yml`)
Postgres 17, Mailpit (local mailbox, UI on 7225), API (applies migrations as it starts), worker,
web, shop, media, admin; data in named volumes. Ports, hosts and per-environment differences: [Environments](environments.md).
`pnpm dev` and `dotnet watch` can run outside Docker against the same Postgres.
`.env.example` documents every key with a safe development default.

## Production (`docker-compose.prod.yml`)
- Images from `ghcr.io/brana-software-solution/lalibela-wonders/<image>:${IMAGE_TAG}` (CI pushes them; `deploy.yml` sets the path from the repository).
- All ports bound to `${BIND_ADDRESS:-127.0.0.1}`; port range `66xx` to stay clear of other stacks ([Environments](environments.md#hosts-and-ports)).
- `restart: always`, healthchecks, `depends_on: condition: service_healthy`.
- Postgres on a named volume; Data Protection keys on a named volume owned by `app`.
- nginx (`scripts/deploy/nginx-sites.sh`, `lalibela-proxy.conf`) terminates TLS and routes the five hosts per environment; the `www.` → apex redirect lives there.
- Runs on BranaPay's test and production servers as its own compose project (`lalibela-wonders-test`, `lalibela-wonders`), own `DEPLOY_DIR`, own `.env`, own ports; `deploy.sh` checks the ports are not taken by the other stack.

## One-time setup (per environment)
Repository: `brana-software-solution/lalibela-wonders`, on BranaPay's servers ([ADR 0009](../architecture/decisions/0009-hosting-and-deployment.md)).

**GitHub**
1. Create the repository in the `brana-software-solution` organisation (private), push `dev`, then
   `staging` and `master` from it. Protect `master` and `staging` as BranaPay does.
2. Settings → Environments: `test` and `production` (production with required reviewers). In each:
   variable `DEPLOY_DIR` (`/srv/lalibela-wonders-test`, `/srv/lalibela-wonders`) and secret
   `ENV_FILE`: the filled-in `.env.production.example` (with `LW_ENVIRONMENT=test` or `production`,
   its own passwords, `JWT_SIGNING_KEY`, `REVALIDATE_SECRET`, R2 keys and Zoho password).
3. Packages: after the first CI run, check the images in ghcr.io are linked to the repository, so
   the deploy job's token can pull them.

**Each server** (BranaPay's test server for `test`, its production server for `production`)
1. Register a self-hosted runner for this repository (Settings → Actions → Runners), as a user
   with Docker access, in its own folder beside BranaPay's, with the label `test` or `production`.
   Run it as a service (`./svc.sh install`).
2. Create `DEPLOY_DIR`, owned by the runner's user.
3. DNS: the five hosts ([Environments](environments.md#hosts-and-ports)) point at the server
   (through Cloudflare); certificates with certbot, one per host or one for all (`--cert-name`).
4. nginx: `bash scripts/deploy/nginx-sites.sh --base staging.lalibelawonderstours.com --ports 66 > /etc/nginx/conf.d/lalibela-wonders-test.conf`
   (production: `--base lalibelawonderstours.com --www`), install `lalibela-proxy.conf` as
   `/etc/nginx/lalibela-proxy.conf`, then `nginx -t && systemctl reload nginx`. The sites refuse
   `/api/revalidate` from outside and allow 22 MB bodies on `api.` and `admin.` (image uploads).
5. R2: the bucket, domain and token below.

Then `git push origin dev:staging` deploys test.

## Deploy (`scripts/deploy/deploy.sh`, run by `deploy.yml`)
1. Pull the six images for `IMAGE_TAG`.
2. Run the migration bundle; stop on failure.
3. `docker compose up -d` the new version; wait for all healthchecks.
4. Run smoke checks (`scripts/smoke/run-all.sh`: each public host's home, a tour, a product, enquiry with the Turnstile test key, admin login page).
5. On failure, redeploy the previous tag and alert.

Migrations must be backward-compatible with the previous app version (expand, then contract in a later release) so a rollback is always safe.

## Image storage on Cloudflare R2 (once per environment)
[ADR 0014](../architecture/decisions/0014-images-and-object-storage.md). Done by hand in the Cloudflare dashboard, then recorded in the environment's `ENV_FILE`.
1. Create the bucket: `lw-test` for test, `lw-prod` for production. Turn on object versioning.
2. Connect the custom domain: `img.staging.lalibelawonderstours.com` or `img.lalibelawonderstours.com`.
3. Add a WAF rule on that host that blocks every path not starting with `/v/`. Originals stay private even though the domain is public.
4. Create an R2 API token with Object Read & Write on that bucket only. Put its keys in `STORAGE_ACCESS_KEY` and `STORAGE_SECRET_KEY`. Put the account's S3 endpoint in `STORAGE_SERVICE_URL`, and the custom domain in `STORAGE_PUBLIC_BASE_URL`.
5. The reverse proxy in front of the admin and the API must accept request bodies of at least 21 MB (image uploads).
6. After the first deploy, upload one image in the admin and open its 640 px WebP. That checks R2's signing settings end to end.

## Operations scripts
Now: `deploy.sh`, `backup.sh` (the database and key ring before each deploy) and `nginx-sites.sh`.
Still to adapt from BranaPay before launch (plan 1.5, "Backups"): `offsite-backup.sh` (to R2, 30-day
retention), `restore.sh` / `restore-latest.sh`, `server-check.sh` (disk, certificates, containers).
Restore is tested quarterly and the result noted in `docs/releases/`.

## Environment keys (minimum)
The full list, with defaults, is `.env.example`; differences per environment are in [Environments](environments.md).
`POSTGRES_*`, `JWT_SIGNING_KEY`, `WEB_PUBLIC_URL`, `SHOP_PUBLIC_URL`, `MEDIA_PUBLIC_URL`, `ADMIN_PUBLIC_URL`, `API_PUBLIC_URL`,
`FILES_PUBLIC_URL`, `R2_*`, `SMTP_HOST` (Zoho), `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM_ADDRESS`,
`WEBPUSH_PUBLIC_KEY`, `WEBPUSH_PRIVATE_KEY`, `WEBPUSH_SUBJECT`, `EMAIL_REPLY_TO`, `TURNSTILE_*`, `REVALIDATE_SECRET`, `BOOTSTRAP_ADMIN_EMAIL`,
`BOOTSTRAP_ADMIN_PASSWORD`, `DEPLOYMENT_BADGE` (empty in production).
`deploy.yml` refuses to deploy if a required key is empty.
