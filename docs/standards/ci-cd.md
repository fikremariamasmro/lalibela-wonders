# CI/CD Standard

Modelled on BranaPay's `ci.yml` and `deploy.yml`.

## Branches and triggers
- Feature branches → pull request into `dev`. CI runs on every pull request into `dev`.
- `dev` fast-forwards to `staging` (CI in full, images built, deployed to the test server), then `staging`
  fast-forwards to `master` (production, after approval).
- `pull-request-target.yml` turns away pull requests aimed directly at `staging` or `master`.

## Keeping within the Actions minutes
GitHub-hosted minutes are limited, so each commit is checked and built **once**:
- **Master reuses staging's images.** The `promote` job looks for the commit's `sha-<commit>` images; when staging
  built them (always, when master is a fast-forward of staging), it only tags them `master` and `latest` (about a
  minute) and every other job is skipped. Production then runs exactly what test ran. A master commit that never went
  through staging is checked and built in full.
- **No double builds.** On a push the images build the apps, so `web` runs `pnpm build` in pull requests only.
- **End-to-end tests run locally**, against `docker compose up`, before pushing `staging` (`pnpm --filter e2e test`);
  BranaPay runs them in CI, which costs about 30 minutes a run.
- `concurrency: ci-${{ github.ref }}` with `cancel-in-progress: true`: a newer push stops the older run.
- Deploys run on the servers' self-hosted runners, which cost no minutes.

A full staging run is about 25 minutes of runner time (API tests ~8, web checks ~5, scans ~4, seven image builds and
scans in parallel); a master promotion about 1.

## `ci.yml` jobs

| Job | Steps |
|---|---|
| `promote` | Master only: tags the staging-built images `master`/`latest` when they exist, and the rest is skipped |
| `api` | `dotnet build -c Release` (warnings are errors), unit, architecture and integration tests (Testcontainers Postgres), migrations match the model |
| `web` | `pnpm install --frozen-lockfile`, messages completeness, lint, typecheck, package tests; `next build` of every app in pull requests |
| `security` | `scripts/security-audit.sh` (known vulnerabilities in NuGet and npm packages) |
| `scripts` | ShellCheck on every script (they run on the servers) |
| `secrets` | gitleaks CLI (pinned image; the action needs a paid licence for organisation repositories) over the whole history; reviewed exceptions in `.gitleaksignore`, each with its reason |
| `docs` | Pull requests: code changed without its docs fails (`scripts/check-docs.sh`) |
| `images` | Push to `staging` (or a master commit not built yet), after all above: build `api`, `migrator`, `worker`, `web`, `shop`, `media`, `admin` with the GHA cache; Trivy (pinned image) scans each before it is pushed; push `sha-<commit>` and the branch tag (`latest` on master) |

`permissions: contents: read` by default, `packages: write` only in `promote` and `images`.

## `deploy.yml`
Triggered by a successful CI `workflow_run` on `staging` (→ `test` environment) or `master`
(→ `production`, required reviewer), or by hand with an image tag (rollback). Runs on the
environment's self-hosted runner; see [Docker and deployment](docker-and-deployment.md).
After a production deploy: ZAP baseline against the live site (report only), release notes check.

## `codeql.yml`
C# and JavaScript/TypeScript, weekly and on pull requests into `dev`.

## Dependabot
Weekly (Monday 06:00 Africa/Addis_Ababa) into `dev`, grouped minor+patch per ecosystem: npm,
nuget (`/api`), docker, github-actions (monthly). Security updates as soon as published.

## Releases
Production releases are tagged `vX.Y.Z` (semantic versioning) with `docs/releases/vX.Y.Z.md`:
changes, migrations, config keys added, rollback notes.
