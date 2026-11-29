# 0001 Follow BranaPay's conventions, without multi-tenancy, in a new monorepo

**Status:** Accepted, 2026-11-29 (decided with the product owner)

## Context
The team already builds and operates BranaPay. Reusing its layout, pipelines, security and
notification patterns means shared skills and shared operations. But BranaPay is a multi-tenant
SaaS; Lalibela Wonders is one business. Copying tenancy would add cost with no benefit.

## Decision
- **A new repository**, `lalibela-wonders` (name to confirm), shaped like BranaPay: `api/` (.NET
  solution), `apps/*` and `packages/*` (pnpm workspace), `scripts/`, root Dockerfiles and compose
  files, `.github/workflows`, `docs/`.
- **The platform is rebuilt**, not patched. The v1 site (`website` repo) stays live unchanged
  until cut-over at the end of Phase 1, then is archived. Its content and images are imported, not
  its code.
- These docs live in the new repo's `docs/` and are maintained there; the v1 `website` repo is a read-only reference.
- Adopt: module-per-project with Shared-only references, command/query handler classes,
  `/api/v1/<module>` routes with `ApiEnvelope`, audit in the same save, outbox + worker,
  architecture tests, Testcontainers integration tests, `web-security` CSP and headers,
  `proxy.ts` language routing, `manifest.ts` + `sw.js` PWA, the notification module design,
  one Next.js app per subdomain on a shared `packages/ui` (as BranaPay's portal, link, scanner and
  website), multi-stage Docker images, GHCR + self-hosted deploy, Dependabot,
  `security-audit.sh`, ZAP baseline, smoke scripts, docs-before-code.
- Drop: tenants, merchants, row-level security, entitlements, `IModuleAccessService`, module
  billing, Test/Live worlds per merchant, provider emulators. Authorization is role- and
  permission-based for staff only.
- Shared BranaPay packages (`web-security`, `ethiopian-calendar`) are copied in and owned here.

## Consequences
- Contributors who know BranaPay are productive immediately; its docs are a valid reference
  where these are silent, except for anything tenant-related.
- Divergences are recorded as revisions here so the two codebases don't drift by accident.
- The v1 `website` repo receives no further feature work.
