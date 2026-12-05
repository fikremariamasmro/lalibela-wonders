# Environments Standard

Three environments, one set of images. What differs between them is only the `.env` each one
runs with. The pattern follows BranaPay.

| | Development (local) | Test | Production |
|---|---|---|---|
| `LW_ENVIRONMENT` | `development` | `test` | `production` |
| Where | Developer machine, `docker-compose.yml` | BranaPay's test server, compose project `lalibela-wonders-test` | BranaPay's production server, compose project `lalibela-wonders` |
| Git branch | any feature branch | `staging` | `master` |
| Deployed by | `docker compose up` / `pnpm dev` / `dotnet watch` | `deploy.yml` → `test` GitHub environment | `deploy.yml` → `production` GitHub environment (approval) |
| `.env` comes from | `.env.example` copied to `.env` | `ENV_FILE` secret of the `test` environment | `ENV_FILE` secret of the `production` environment |
| `ASPNETCORE_ENVIRONMENT` | `Development` | `Production` | `Production` |
| Badge on every app | **DEV** (purple) | **TEST** (amber) | none |
| Search engines | `noindex` | `noindex` + a password on the public sites | indexed, IndexNow |
| Email | **Mailpit** local mailbox — nothing leaves the machine | Zoho SMTP; every email goes to `EMAIL_DEV_RECIPIENT` only, unless it is empty | Zoho SMTP, real recipients |
| Two-factor sign-in (`IDENTITY_TWO_FACTOR`, `IDENTITY_EMAIL_CODES`) | `off`: password only | `optional`: each user turns it on in My account, authenticator or emailed code (with `EMAIL_DEV_RECIPIENT` set, codes go there) | `required`: authenticator app only |
| Pictures | Volume `files_dev`, served by the API at http://localhost:7208 | Volume `files` on the test server, served at `files-test.lalibelawonderstours.com` | Volume `files` on the production server, served at `files.lalibelawonderstours.com`, mirrored nightly off-site |
| Database | Postgres container, named volume `postgres_dev` (`docker compose down -v` resets it) | Postgres container, named volume | Postgres container, named volume, nightly off-site backup |
| Seed data | `SEED_MODE=Demo` (v1 content, demo enquiries) | `SEED_MODE=Demo` | `SEED_MODE=System` (roles and the bootstrap admin only) |
| Turnstile | Cloudflare's always-pass test keys | Test keys | Real keys |
| Analytics and pixels | Off | Off | On after consent |
| Web Push | Published development VAPID pair from `.env.example` | Own pair (`node scripts/generate-vapid-keys.mjs`) | Own pair; the development pair is refused |

`LW_ENVIRONMENT` decides the badge, `noindex`, and whether emails are redirected. Production is
the only deployment without a badge (BranaPay's `deploymentBadge()` pattern), so a copy that's
missing the variable defaults to showing a badge rather than looking like production. Test data is
never copied to production, and production data is never copied to development without
anonymisation.

## Hosts and ports

DNS is at NameSilo (`A` records). The API has no public host; the apps reach it inside Docker.

| Service | Local URL | Local port | Server port (bound to 127.0.0.1) | Test host (196.188.249.105) | Production host (196.189.119.52) |
|---|---|---|---|---|---|
| Postgres | — | 7201 | 6801 | — | — |
| API | http://localhost:7202 | 7202 | 6802 | — (SSH tunnel) | — (SSH tunnel) |
| Tours (`web`) | http://localhost:7203 | 7203 | 6803 | `test.lalibelawonderstours.com` | `lalibelawonderstours.com` (and `www.` → it) |
| Shop | http://localhost:7204 | 7204 | 6804 | `shop-test.lalibelawonderstours.com` | `shop.lalibelawonderstours.com` |
| Media | http://localhost:7205 | 7205 | 6805 | `media-test.lalibelawonderstours.com` | `media.lalibelawonderstours.com` |
| Portal (`admin`) | http://localhost:7206 | 7206 | 6806 | `portal-test.lalibelawonderstours.com` | `portal.lalibelawonderstours.com` |
| Worker (health) | http://localhost:7207 | 7207 | 6807 | — | — |
| Files (pictures: the API's second port) | http://localhost:7208 | 7208 | 6808 | `files-test.lalibelawonderstours.com` | `files.lalibelawonderstours.com` |
| Mailpit (inbox UI) | http://localhost:7225 | 7225 | — | — | — |

Test and production share the domain, so test's language cookie stays on each host (`COOKIE_DOMAIN` empty) and
production's is shared by its sites (`.lalibelawonderstours.com`).

Local ports use 72xx so this stack runs beside a local BranaPay stack (60xx, Mailpit on 8025).
Server ports use 68xx, clear of the other stacks on BranaPay's servers (BranaPay 64xx, Tasa 66xx, Kulfo 67xx, others 60xx and 70xx); `deploy.yml` refuses to deploy if another
container holds one.

## Local mailbox (Mailpit)
- `docker compose up` always starts Mailpit (`axllent/mailpit`, the same image as BranaPay). The API and worker send to `mailpit:1025` with no TLS or authentication.
- Read every email the platform sends at **http://localhost:7225**: booking acknowledgements, payment instructions, staff alerts, password resets.
- Running the API outside Docker (`dotnet watch`) sends to `localhost:1025`. Compose publishes that SMTP port on 127.0.0.1 only.
- Test the mail settings any time from the admin: Notifications → Delivery log → *Send me a test email*.
- Unlike BranaPay, where Mailpit is an opt-in profile, the local stack can't reach a real mail server unless a developer edits `.env` on purpose. Nothing can email a real customer from a laptop.

## Quick start (local)
```bash
cp .env.example .env
docker compose up --build          # everything: Postgres, Mailpit, API, worker, four apps
# or, to work on code with hot reload:
docker compose up postgres mailpit
cd api && dotnet watch --project src/LalibelaWonders.ApiHost   # http://localhost:7202 (migrates on start)
pnpm install && pnpm dev:web                                    # http://localhost:7203
ENV_FILE=.env bash scripts/smoke/run-all.sh                     # checks every service
```
The API reference (Scalar) is at http://localhost:7202/scalar in Development.

## Files
- `.env.example`: every key, with safe development defaults. Copy it to `.env` and it works with no edits. Committed.
- `.env.production.example`: the keys a server needs. Values are placeholders, required ones are marked, and the same file serves test and production. Committed. The filled-in copy lives only in the GitHub environment's `ENV_FILE` secret.
- `.env`: never committed (`.gitignore`); written by `deploy.yml` on the servers with `umask 177`.

## Rules
- Any new configuration key goes into `.env.example`, `.env.production.example`, both compose
  files, this document's table if it differs per environment, and the release notes.
- The API and worker refuse to start in `test` or `production` with a missing or development-default secret (`StartupSecrets`).
- Browser-visible values (`NEXT_PUBLIC_*`) are kept to public URLs. Anything else is read on the server at request time, so one image serves both test and production.
