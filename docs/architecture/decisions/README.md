# Architecture decisions

One record per decision that shapes the whole system. Each says what we decided, why, and what
it costs. A decision is changed by adding a dated revision or a new record that supersedes it,
never by editing an accepted one silently. **Proposed** records need the product owner's or tech
lead's confirmation before the work they affect starts.

| # | Decision | Status |
|---|---|---|
| [0001](0001-follow-branapay-conventions.md) | Follow BranaPay's conventions, without multi-tenancy, in a new monorepo; rebuild, don't patch v1 | Accepted |
| [0002](0002-modular-monolith.md) | One .NET modular monolith; each module owns its entities, DbContext and schema | Accepted |
| [0003](0003-frontend-apps.md) | One Next.js app per subdomain (web, shop, media, admin) on one design system | Accepted |
| [0004](0004-dynamic-content.md) | Content and media live in the database and object storage, not in the repo | Accepted |
| [0005](0005-i18n.md) | Languages are URL prefixes (en, de, fr at launch; am, it later); translations per field | Accepted |
| [0006](0006-subdomain-apps.md) | Shop and media are separate apps on `shop.` and `media.` | Accepted |
| [0007](0007-payments-manual-first.md) | Payments are recorded manually first; a global gateway plugs in later | Accepted |
| [0008](0008-worker-and-outbox.md) | Side effects go through an outbox and a separate worker, not Hangfire | Accepted |
| [0009](0009-hosting-and-deployment.md) | Docker Compose on BranaPay's test and production servers, deployed by self-hosted runners | Accepted |
| [0010](0010-notifications.md) | Notifications: email (Zoho), in-app inbox and Web Push from one template catalogue | Accepted |
| [0011](0011-ai-features.md) | AI runs only on the server, assists staff first, and never publishes on its own | Proposed |
| [0012](0012-audit-and-traceability.md) | Every change is audited and every request is traceable | Accepted |
| [0013](0013-csp-and-rendering.md) | Public pages render once at run time and are cached; only the admin uses a per-request CSP nonce | Accepted |
| [0014](0014-images-and-object-storage.md) | Images are processed with libvips and stored in S3-compatible storage (R2; RustFS locally) | Accepted |
| [0015](0015-ethiopian-calendar.md) | Festival dates are computed from the Ethiopian calendar, in the API and in one shared test table | Proposed |

## Still to decide
- **Payment gateway** (global, card + wallets): a new ADR when chosen; until then [0007](0007-payments-manual-first.md) applies.
- **AI features** ([0011](0011-ai-features.md)): confirm scope and monthly budget before Phase 1.2.
- **Repository name and GitHub organization** for the new monorepo.
