# Security Standard

Target: OWASP ASVS level 2; PCI DSS SAQ A (we never see card data).

| Area | Control |
|---|---|
| Identity | ASP.NET Core Identity; 15-minute JWT access token + rotating refresh token, both in `httpOnly`, `Secure`, `SameSite=Lax` cookies set by the admin app; 2FA (authenticator app) required for all staff in production; optional on test (authenticator or emailed code) and off on a developer's machine; lockout after repeated failures; new-device login notification |
| Authorization | Roles `Admin`, `Editor`, `BookingsManager`, `ShopManager`, `Guide` mapped to permission codes; every handler checks its permission; 403 paths tested |
| Cookies across subdomains | Only language choice and consent on `.lalibelawonderstours.com`; session cookies host-only on `portal.`; cart cookie host-only on `shop.` |
| Admin exposure | `portal.` host only, `noindex`, staff sign-in with two-factor; the API has no public host |
| CSRF / cross-site | Front-end `proxy.ts` refuses cross-site non-GET requests (`isCrossSiteRequest`); cookies `SameSite`; API CORS limited to own origins |
| Headers | CSP per [ADR 0013](../architecture/decisions/0013-csp-and-rendering.md): per-request nonce on admin, static policy on public apps (no `unsafe-eval` in production either way), HSTS (preload after launch), `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `frame-ancestors 'none'`, `poweredByHeader: false`, Kestrel `AddServerHeader = false`. `SecurityHeadersTests` asserts them |
| Input | Validation on every command with length limits; body size limit 256 KB (uploads raised per endpoint); EF parameterised queries; rich text sanitised on save (allow-list); email templates HTML-encode every field |
| Uploads | Type sniffed from content, size limit, re-encoded, EXIF/GPS stripped, stored on the server's `files` volume; only resized copies are served, from the files host (`/v/…` only, types from an allowlist); originals never |
| Abuse | Rate limits per IP on enquiry, trip request, checkout, login, AI planner; Turnstile on public forms; nginx in front of every host |
| Payments | Now: server-computed amounts; payments recorded only by staff with `payments.record` permission, audited, with reference and optional proof; second-person confirmation above a threshold; bank details shown only in emails and the order page, from site settings. Later (gateway): hosted checkout only (SAQ A), signature-verified idempotent webhooks, verify call before marking paid ([ADR 0007](../architecture/decisions/0007-payments-manual-first.md)) |
| Secrets | Never in git (`.env*` ignored; gitleaks in CI). Per-environment `ENV_FILE` GitHub secret written at deploy with `umask 177`; `StartupSecrets.EnsureConfigured` refuses to start with missing or default secrets; JWT key ≥ 32 chars; rotated yearly |
| Data | Collect only what bookings and shipping need; no passport numbers online; personal data masked in logs and audit diffs; Postgres not exposed beyond localhost; encrypted off-site backups |
| Supply chain | NuGet audit fails the build; `scripts/security-audit.sh` (dotnet vulnerable + `pnpm audit --prod`); Dependabot weekly; CodeQL; Trivy scan of images; base images pinned; pnpm `allowBuilds` and `overrides` reviewed |
| Dynamic testing | OWASP ZAP baseline against staging on every release (`scripts/zap-baseline.sh`, rules in `scripts/zap/rules.tsv`) |
| Privacy | Cookie consent before analytics/pixels; privacy policy covering Ethiopia's Personal Data Protection Proclamation and GDPR; data export and deletion on request |
| Containers | Non-root users, read-only where possible, only required packages, healthchecks, ports bound to `127.0.0.1` |

## Reporting
Security issues go to the tech lead privately; fixes ship as a patch release with notes in `docs/releases/`.

## Turnstile (2026-12-02)
The enquiry form, the trip builder and the review form show Cloudflare Turnstile when the web app has
`TURNSTILE_SITE_KEY` (fetched at runtime from `/api/config`, as pages are built once for every environment); the
API refuses a send without a token Cloudflare confirms when it has `Turnstile:SecretKey` (env `TURNSTILE_SECRET_KEY`),
passing the client's address. Both empty: off (local, tests). If Cloudflare can't be reached, the send is refused and
the form suggests WhatsApp. The site's CSP always allows `https://challenges.cloudflare.com` for scripts and frames.

## Checking it (2026-12-03)
- `pnpm smoke:headers` (scripts/smoke/headers.sh): every app page has a CSP with `frame-ancestors 'none'` and
  `object-src 'none'`, nosniff, a referrer policy, `X-Frame-Options: DENY`, a permissions policy and HSTS, and no
  `Server` or `X-Powered-By`; the API has `default-src 'none'`, nosniff and a cache policy. Run after each deploy with
  the environment's addresses.
- `pnpm zap:baseline` (scripts/zap-baseline.sh): OWASP ZAP's passive scan of the tours site, the admin sign-in and the
  API; accepted findings, each with its reason, in `scripts/zap/rules.tsv`.
- In CI: gitleaks (secrets), Trivy (images), CodeQL, and `pnpm audit:security` (dependencies).
