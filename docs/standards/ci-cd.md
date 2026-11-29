# CI/CD Standard

Modelled on BranaPay's `ci.yml` and `deploy.yml`.

## Branches and triggers
- Feature branches → pull request into `dev`. CI runs on every pull request into `dev`.
- `dev` fast-forwards to `staging` (deploys to the test server) and to `master` (deploys to
  production after approval). CI runs again on the push to `staging`/`master` and builds images.
- `pull-request-target.yml` turns away pull requests aimed directly at `staging` or `master`.

## `ci.yml` jobs

| Job | Steps | Path filter |
|---|---|---|
| `api` | `dotnet build -c Release` (warnings are errors), unit tests, architecture tests, integration tests (Testcontainers Postgres), coverage report | `api/**` |
| `web` | `pnpm install --frozen-lockfile`, lint (incl. no literal strings), typecheck, package unit tests (Vitest), messages completeness check, API client freshness check, `next build` for all four apps | `apps/**`, `packages/**` |
| `e2e` | Compose stack up, Playwright: enquiry → quote → staff records deposit → confirmed (and place order → record payment → ship from Phase 2), axe on every page type | any app or API change |
| `lighthouse` | Lighthouse CI on the tours home, a tour, a destination, a product, a story: Performance ≥ 90, SEO = 100, Accessibility ≥ 95, Best Practices ≥ 95 | `apps/{web,shop,media}/**` |
| `security` | `scripts/security-audit.sh`, gitleaks | always |
| `docs` | Fails if `api/src/LalibelaWonders.Modules.<Name>/**` changed without `docs/modules/<code>/**`; markdown link check | always |
| `images` | (push to `staging`/`master` only, after all above) build `api`, `worker`, `web`, `shop`, `media`, `admin` with BuildKit GHA cache; Trivy scan; push `sha-<commit>`, branch, `latest` | — |

`concurrency: ci-${{ github.ref }}` with `cancel-in-progress: true`; `permissions: contents: read`
by default, `packages: write` only in `images`.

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
