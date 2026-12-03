# System Architecture

## Components

```mermaid
flowchart TB
  subgraph Visitors
    G[Google, Bing, Maps]
    AI[AI assistants]
    S[Social links]
    STAFF[Dave and staff]
  end
  CF[Cloudflare: DNS, CDN, WAF, Turnstile, bot rules]
  G & AI & S & STAFF --> CF
  CF --> NGX[nginx on the server: TLS, one site per host]
  subgraph Stack[Docker Compose project lalibela-wonders]
    WEB[apps/web<br/>apex: tours]
    SHOP[apps/shop<br/>shop.]
    MEDIA[apps/media<br/>media.]
    ADM[apps/admin<br/>admin., noindex]
    API[ApiHost<br/>api. /api/v1/*]
    WRK[Worker<br/>outbox, notifications,<br/>reminders, feeds]
    PG[(PostgreSQL 17<br/>one schema per module)]
  end
  NGX --> WEB & SHOP & MEDIA & ADM & API
  WEB & SHOP & MEDIA -->|server-side fetch| API
  ADM -->|same-origin proxy| API
  API --> PG
  WRK --> PG
  WRK -->|revalidate tags| WEB & SHOP & MEDIA
  API & WRK --> R2[(Cloudflare R2<br/>media)]
  subgraph External[Called only from API or Worker]
    MAIL[Zoho SMTP]
    PUSH[Web Push services]
    LLM[AI model API]
    DHL[DHL Express]
    GW[Payment gateway<br/>later]
  end
  WRK --> MAIL & PUSH & DHL
  API --> LLM
  API -.later.-> GW
```

- **One app per host** ([ADR 0003](decisions/0003-frontend-apps.md), [ADR 0006](decisions/0006-subdomain-apps.md)).
  The three public apps render every page on the server (static generation with cache tags), so
  crawlers and AI assistants get full HTML. They call the API server-to-server; the browser only
  calls its own app's route handlers (forms, cart), which forward to the API.
- **`apps/admin`** is a client-heavy PWA behind login. Its browser calls go to its own origin and
  are forwarded to the API with the session cookie (BranaPay portal pattern).
- **Browsers never call third parties directly**, except Turnstile, consented analytics, and YouTube embeds after a click.
- **The API** holds every business rule. **The Worker** runs everything asynchronous from the
  outbox. Both are built from the same solution.
- **Payments are manual** until a global gateway is chosen ([ADR 0007](decisions/0007-payments-manual-first.md)); the dotted line is the future adapter.

## Modules and their schemas

| Module | Schema | Owns | Main app |
|---|---|---|---|
| Identity | `identity` | users, roles, refresh tokens, 2FA, push subscriptions | admin |
| Audit | `audit` | append-only audit log | admin |
| Notifications | `notifications` | templates, deliveries, inbox items, preferences | admin |
| Media | `media` | assets, variants, alt texts, galleries | all |
| Catalog | `catalog` | destinations, attractions, tours, days, price tiers, departures, FAQs, festivals | web |
| Content | `content` | pages, guide pages, stories, media kit, redirects, site settings | web, media |
| Bookings | `bookings` | enquiries, trip requests, quotes, bookings, travellers, status history | web |
| Payments | `payments` | payment requests, payments, refunds, FX rates | admin |
| Shop | `shop` | categories, products, variants, stock, artisans, carts, orders, shipping, shipments | shop |
| (shared) | `outbox` | outbox messages, processed-message log | — |

Cross-module references are IDs plus snapshots, never foreign keys across schemas
([ADR 0002](decisions/0002-modular-monolith.md)).

## Key flows

### Publish an edit
Admin saves a tour → `Catalog` command handler updates the tour, writes the audit row and stages
`catalog.tour.changed` in the outbox in one `SaveChanges` → worker posts cache tags (`tour:<slug>`,
`tours`, `destination:<slug>`) to the apps that show them (`web`, and `shop`/`media` where the tour
is cross-linked) → next request regenerates the page → IndexNow ping (production only).

### Book a tour and pay a deposit (manual)
Visitor submits a booking request on `apps/web` → Bookings creates an enquiry, acknowledges by
email, alerts staff (in-app, push, email) → staff send a quote; Payments creates the deposit
request and emails payment instructions → customer pays by the stated method → staff record the
payment with reference and proof → `payments.payment_recorded.{owner}` → booking `DepositPaid` →
confirmation email.

### Notify
A module stages `notifications.requested` with the event code, audience and fields → worker
renders one delivery per recipient and channel (email via Zoho, in-app, Web Push) in the
recipient's language → dispatcher claims, sends, retries with backoff → every attempt recorded
([ADR 0010](decisions/0010-notifications.md)).

## Environments
Full detail (ports, email, storage, seed data, badges): [Environments standard](../standards/environments.md).

| Environment | Hosts | Where | Deploys |
|---|---|---|---|
| Development | `localhost:72xx` via `docker-compose.yml` (Postgres, Mailpit, API, worker, four apps) | Developer machine | On save (`pnpm dev`, `dotnet watch`) |
| Test | `staging.`, `shop.staging.`, `media.staging.`, `admin.staging.`, `api.staging.` — basic auth, `noindex`, TEST badge | BranaPay's test server, own compose project | Every push to `staging` that passes CI |
| Production | apex, `shop.`, `media.`, `admin.`, `api.` (`www.` → apex) | BranaPay's production server, own compose project | Push to `master` that passes CI, after approval on `production` |

## Performance budget
LCP < 2.5 s, INP < 200 ms, CLS < 0.1 on a mid-range phone over 4G; ≤ 1 MB transferred on a tour
or product page; JS on public pages ≤ 150 KB gzipped; hero image ≤ 180 KB AVIF. Enforced by
Lighthouse CI ([Testing and quality](../standards/testing-and-quality.md)).
