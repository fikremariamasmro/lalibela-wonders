# Lalibela Wonders Documentation

The platform behind lalibelawonderstours.com: tours and travel (apex), an online shop (`shop.`),
and a stories and media hub (`media.`), each its own app, plus a staff admin (`admin.`). It is a single business, not a SaaS: there are no tenants, merchants or
plans. Its engineering conventions follow BranaPay (`brana-software-solution/branapay`), minus
everything multi-tenant.

> This is the new `lalibela-wonders` repository ([ADR 0001](architecture/decisions/0001-follow-branapay-conventions.md)).
> The v1 site (`../website`) is a read-only reference: its content and images are imported, its code is not reused.

## Start here
1. [Implementation plan](implementation-plan.md): phases, backlog, milestones, quality gates.
2. [Overview](00-overview/overview.md): the business, the three divisions, the user journeys, KPIs.
3. [Current site audit](00-overview/current-site-audit.md): what the v1 site gets wrong and what we keep.
4. [System architecture](architecture/system-architecture.md): components, environments, data flow.
5. [Architecture decisions](architecture/decisions/README.md): one record per system-wide decision.

## How to navigate
- `00-overview/`: product overview, glossary, technology stack, current-site audit.
- `architecture/`: system-wide architecture that changes only on major design shifts, and its decisions (ADRs).
- `modules/`: one folder per back-end module, all following [`_module-template`](modules/_module-template/README.md).
- `api/`: cross-module API standards. Each module's endpoints live in its own folder.
- `standards/`: how we build: [environments](standards/environments.md) (dev, test, prod), modules, front end, [revalidation](standards/revalidation.md), SEO and AI,
  security, media, PWA, Docker and deployment, CI/CD, testing, observability, git workflow, brand and UI.
- `releases/`: one file per tagged release (`vX.Y.Z.md`): what changed, migrations, rollback.
- `archive/`: superseded documents, kept for history. Never build from them.

## Modules

| Module | Code | Phase | Status |
|---|---|---|---|
| [Identity](modules/identity/README.md) | `identity` | 1 | built |
| [Audit](modules/audit/README.md) | `audit` | 1 | built |
| [Notifications](modules/notifications/README.md) | `notifications` | 1 | built |
| [Media](modules/media/README.md) | `media` | 1 | built |
| [Catalog](modules/catalog/README.md) (destinations, tours, festivals) | `catalog` | 1 | planned |
| [Content](modules/content/README.md) (pages, guides, stories, redirects, site settings) | `content` | 1 / 3 | planned |
| [Bookings](modules/bookings/README.md) | `bookings` | 1 | planned |
| [Payments](modules/payments/README.md) | `payments` | 1 | planned |
| [Shop](modules/shop/README.md) | `shop` | 2 | planned |

## Documentation rules
Before adding a Markdown file, decide what it describes:
- System-wide architecture goes in `architecture/`. A decision that shapes the whole system gets a numbered ADR.
- A specific module goes in `modules/<module>/`.
- An API, coding, testing or operations standard goes in `api/` or `standards/`.

**Docs before code.** A module's folder is completed from `_module-template` (domain model, data
model, API reference, permissions, workflows, changelog) and reviewed *before* its project
`LalibelaWonders.Modules.<Name>` is created. Each module currently has a `README.md` stating its
purpose and scope; the remaining template files are added in step 0 of that module's work (see
[Module development standard](standards/module-development-standard.md)).

**Docs change with code.** A pull request that changes a module's behaviour, endpoints, tables,
permissions or notifications updates that module's docs and `changelog.md` in the same pull
request. CI fails a change under `api/src/LalibelaWonders.Modules.<Name>/` that has no change under
`docs/modules/<code>/` (see [CI/CD](standards/ci-cd.md)).

**Decisions are not edited silently.** An accepted ADR is changed by adding a dated revision or a
new ADR that supersedes it.

## Source material
- Business plan exported from the shared doc (29 Nov 2026), kept outside the repo in
  `resource/lalibela-wonders-docs/`: overview, system design, implementation plan, SEO and AI
  indexing, social and growth. These docs turn that plan into engineering decisions; where they
  differ, the reason is recorded in an ADR.
- Photo library in `resource/images/` and `resource/products/` (≈330 files, 513 MB, mostly HEIC):
  imported through the media pipeline, never committed (see [Media pipeline](standards/media-pipeline.md)).
- v1 site: `../website` (read-only reference; see [current site audit](00-overview/current-site-audit.md)).
- Reference system: the BranaPay repository (`brana/branapay/branapay`), for layout, CI/CD, Docker, security and notification patterns.
