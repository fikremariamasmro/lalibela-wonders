# Technology Stack

Versions are the target at the start of Phase 1; Dependabot keeps them current
(see [CI/CD](../standards/ci-cd.md)). Choices match BranaPay unless noted.

## Back end

| Concern | Choice |
|---|---|
| Runtime | .NET 10 (LTS), `api/global.json` pinned SDK, `Directory.Build.props`: nullable, `TreatWarningsAsErrors`, NuGet audit failing on moderate+ |
| Host | ASP.NET Core minimal APIs in `LalibelaWonders.ApiHost`; OpenAPI with Scalar UI (non-production only) |
| Architecture | Modular monolith, one project per module referencing only `LalibelaWonders.Shared` ([ADR 0002](../architecture/decisions/0002-modular-monolith.md)) |
| Patterns | `*CommandHandlers` / `*QueryHandlers` classes, Result pattern, `ApiEnvelope`, outbox, audit-in-same-save |
| Data | PostgreSQL 17, EF Core + Npgsql, one schema per module, `jsonb` for translations, Postgres full-text search |
| Background work | `LalibelaWonders.Worker` (`BackgroundService`s): outbox, notification dispatch, payment reconciliation, feeds, sitemap pings ([ADR 0008](../architecture/decisions/0008-worker-and-outbox.md)) |
| Identity | ASP.NET Core Identity, short-lived JWT + rotating refresh token in httpOnly cookies, TOTP 2FA for staff |
| Images | NetVips (libvips 8.18): AVIF, WebP and JPEG variants, EXIF stripping; HEIC decoded only in the import script ([ADR 0014](../architecture/decisions/0014-images-and-object-storage.md)) |
| Email | SMTP sender adapter to **Zoho** (Zoho Mail; ZeptoMail if volume grows); Mailpit locally |
| Payments | Manual recording in the Payments module now; a global gateway adapter later ([ADR 0007](../architecture/decisions/0007-payments-manual-first.md)) |
| Logging | Built-in .NET JSON console logging with scopes (as BranaPay); OpenTelemetry traces and metrics (Phase 1.5); correlation id per request |
| Tests | xUnit, NetArchTest-style architecture tests, Testcontainers PostgreSQL |

## Front end

| Concern | Choice |
|---|---|
| Apps | `apps/web` (apex), `apps/shop` (`shop.`), `apps/media` (`media.`), `apps/admin` (`admin.`) ([ADR 0003](../architecture/decisions/0003-frontend-apps.md)) |
| Framework | Next.js 16 (App Router, `proxy.ts`, async request APIs, `output: "standalone"`), React 19, TypeScript strict |
| Workspace | pnpm workspaces (`apps/*`, `packages/*`), `packageManager` pinned in root `package.json` |
| Styling | Tailwind CSS 4, brand tokens in `packages/ui` ([UI design system](../standards/ui-design-system.md)) |
| Components | `packages/ui` on Base UI / shadcn primitives; lucide-react icons; Framer Motion for the public site only |
| i18n | `next-intl`, `/[locale]/` URL prefix, `messages/<locale>.json` for interface text; content translations from the API ([ADR 0005](../architecture/decisions/0005-i18n.md)) |
| Data fetching | Server components with `fetch` + cache tags on the public apps; TanStack Query on `apps/admin` |
| API client | `packages/api-client` generated from the API's OpenAPI document (`openapi-typescript` + `openapi-fetch`) |
| Forms | react-hook-form + zod; Cloudflare Turnstile on public forms |
| Fonts | Self-hosted with `@fontsource-variable`: Playfair Display (headings), Open Sans (body), Noto Sans Ethiopic (Amharic, in every stack) |
| PWA | `app/manifest.ts` + hand-written `sw.js` (BranaPay pattern), Web Push on `apps/admin` ([PWA standard](../standards/pwa.md)) |
| Tests | Vitest for packages, Playwright + `@axe-core/playwright` for end-to-end, Lighthouse CI |

## Platform

| Concern | Choice |
|---|---|
| Containers | Docker multi-stage images: `Dockerfile.api`, `Dockerfile.worker`, `Dockerfile.web` (one file, `APP=web|shop|media|admin`) |
| Registry | GitHub Container Registry, tagged `sha-<commit>`, branch and `latest` |
| Hosting | BranaPay's test and production servers: Docker Compose (own project per product) behind nginx (TLS), self-hosted GitHub runner per environment ([ADR 0009](../architecture/decisions/0009-hosting-and-deployment.md)) |
| Edge | Cloudflare: DNS, CDN, WAF, Turnstile, AI-crawler settings |
| Object storage | Cloudflare R2 (S3 API) for media originals and variants; RustFS (S3-compatible) in the local stack ([ADR 0014](../architecture/decisions/0014-images-and-object-storage.md)) |
| CI/CD | GitHub Actions: `ci.yml`, `deploy.yml`, `pull-request-target.yml`, `codeql.yml`; Dependabot |
| Security scans | CodeQL, `scripts/security-audit.sh` (dotnet + pnpm audit), Trivy image scan, OWASP ZAP baseline, gitleaks |
| Monitoring | Grafana Cloud free tier (or Seq) for logs and traces; uptime checks; alerts to Telegram |
| Analytics | GA4, Search Console, Bing Webmaster, Meta and TikTok pixels — loaded only after cookie consent |
| AI | Claude API from the back end only (`claude-sonnet-5-5` for drafting, `claude-haiku-5-5` for classification) ([ADR 0011](../architecture/decisions/0011-ai-features.md)) |
