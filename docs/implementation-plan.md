# Implementation Plan

As of 29 Nov 2026. Owner: tech lead. Product owner: Dave.

This plan turns the business plan (`resource/lalibela-wonders-docs/`) into a sequenced engineering
backlog built on BranaPay's conventions. Each phase ends with something live. Tick items in this
file as they merge; a phase is done only when its gate is met.

## 0. Decisions

Agreed with the product owner on 29 Nov 2026:

| # | Decision | ADR |
|---|---|---|
| D1 | **New repository** `lalibela-wonders` (BranaPay-shaped monorepo), holding these docs. The v1 `website` repo is a read-only reference. | [0001](architecture/decisions/0001-follow-branapay-conventions.md) |
| D2 | **Rebuild**; the v1 site is not patched and stays live unchanged until cut-over | [0001](architecture/decisions/0001-follow-branapay-conventions.md) |
| D3 | **Separate apps on subdomains** like BranaPay: `apps/web` (apex), `apps/shop` (`shop.`), `apps/media` (`media.`), `apps/admin` (`admin.`) | [0003](architecture/decisions/0003-frontend-apps.md), [0006](architecture/decisions/0006-subdomain-apps.md) |
| D4 | **Languages:** en, de, fr at launch; am and it in Phase 3 | [0005](architecture/decisions/0005-i18n.md) |
| D5 | **Servers:** BranaPay's test and production servers, same deploy model | [0009](architecture/decisions/0009-hosting-and-deployment.md) |
| D6 | **Email: Zoho. Payments: manual for now**; a global gateway is integrated later (no Chapa) | [0010](architecture/decisions/0010-notifications.md), [0007](architecture/decisions/0007-payments-manual-first.md) |

| D7 | **Repository `brana-software-solution/lalibela-wonders`**, beside BranaPay, sharing its CI/CD pattern and its test and production servers (own runner, `DEPLOY_DIR`, ports 68xx) | [0009](architecture/decisions/0009-hosting-and-deployment.md) |
| D8 | **No AI in the product for now**; revisited when there is a budget and a need | [0011](architecture/decisions/0011-ai-features.md) (deferred) |

Still open: payment gateway (later ADR).

**Business inputs needed from Dave:** per-person prices by group size for each tour, deposit %,
cancellation policy, bank transfer details and accepted methods for manual payment, canonical
phone/WhatsApp/email, tour operator and export licences, and for each product: price, size,
material, weight, made-to-order or in stock.

## 1. Target layout

```text
lalibela-wonders/
├─ api/
│  ├─ LalibelaWonders.slnx · global.json · Directory.Build.props
│  ├─ src/
│  │  ├─ LalibelaWonders.ApiHost/          # endpoints, auth, rate limits, CORS, OpenAPI, migrations
│  │  ├─ LalibelaWonders.Shared/           # IModule, ApiEnvelope, Result, audit, outbox, contracts
│  │  ├─ LalibelaWonders.Modules.Identity/ .Audit/ .Notifications/ .Media/
│  │  ├─ LalibelaWonders.Modules.Catalog/ .Content/ .Bookings/ .Payments/ .Shop/
│  │  ├─ LalibelaWonders.Senders.Smtp/ .Senders.WebPush/
│  │  ├─ (LalibelaWonders.Ai/)             # only if AI is taken up later (ADR 0011, deferred)
│  │  └─ LalibelaWonders.Worker/
│  └─ tests/ LalibelaWonders.UnitTests · .ArchitectureTests · .IntegrationTests
├─ apps/
│  ├─ web/     # lalibelawonderstours.com — tours, destinations, festivals, trip builder, guides, legal
│  ├─ shop/    # shop.  — catalogue, cart, checkout, order tracking
│  ├─ media/   # media. — stories, videos, galleries, media kit
│  └─ admin/   # admin. — staff PWA
├─ packages/ ui · api-client · web-security · ethiopian-calendar · seo · site-config
├─ scripts/  deploy/ · smoke/ · import-resources/ · brand/ · security-audit.sh · zap-baseline.sh
├─ Dockerfile.api · Dockerfile.worker · Dockerfile.web
├─ docker-compose.yml · docker-compose.prod.yml · .env.example · .env.production.example
├─ .github/ workflows/{ci,deploy,pull-request-target,codeql}.yml · dependabot.yml
└─ docs/
```

A payment provider project (`LalibelaWonders.Providers.<Gateway>`) is added when the gateway is chosen.
`packages/web-security` and `packages/ethiopian-calendar` are copied from BranaPay and trimmed;
they are owned here, not shared dependencies.

## 2. Phases at a glance

| Phase | Window | Gate |
|---|---|---|
| 0 Quick wins (business, no code) | 1–31 Dec 2026 | Contacts consistent everywhere; Zoho mail live; GA4 + Search Console baselines |
| 1 Tours platform | 4 Jan – 31 Mar 2027 | **Tours site live: bookings with deposits recorded through the platform** |
| 2 Online shop | 15 Mar – 31 May 2027 | **First international order paid, shipped and delivered** |
| 3 Media and reach | Jun – Aug 2027 | `media.` live, am + it locales, newsletter, OTA listings |
| 4 Scale | Sep 2027 → | Payment gateway, AI trip planner, partners, referrals |

The payment gateway may move earlier than Phase 4 once chosen; it changes no other module (ADR 0007).

## 3. Phase 0 — Quick wins (business, no code)
- [ ] One business phone, one WhatsApp number; update Google, Facebook, Instagram, TikTok
- [ ] Zoho Mail on the domain: `hello@`, `bookings@`, `shop@`, `no-reply@`; SPF, DKIM, DMARC records
- [ ] Google Business Profile: address Lalibela, Amhara; categories Tour operator, Tour agency, Gift shop; services with prices; 30+ photos
- [ ] Reserve `lalibelawonders` handles (Instagram, TikTok, YouTube, Facebook, X, Pinterest, Threads)
- [ ] Ask the last 50 guests for a Google review
- [ ] Genna (7 Jan) and Timket (19 Jan) campaign on social with WhatsApp booking (v1 site unchanged)
- [ ] Record price, size, material and weight for every product; reshoot on a plain background
- [ ] GA4, Search Console (Domain property, DNS-verified — covers every subdomain) and Bing Webmaster
- [ ] Push the new repository to GitHub; create environments `test` and `production`; register the runners on BranaPay's servers

## 4. Phase 1 — Tours platform (12 weeks)

### 1.1 Foundation — weeks 1–2
- [x] Docs reviewed and committed
- [x] ADR 0011 (AI scope and budget) decided: deferred, no AI for now (2026-11-30)
- [x] `api/` skeleton: ApiHost, Shared (`IModule`, `ApiEnvelope`, `ModuleDbContext`, `AppDbContext`, outbox, audit, correlation, exception handler, startup secrets check), Worker
- [x] Architecture tests: module, host, sender and provider boundaries
- [ ] Architecture tests per module as modules land: CQRS conventions and "every command audits" done; data ownership still to add (with the first cross-module read)
- [x] Identity module (docs → code): staff sign-in, roles, TOTP 2FA, refresh rotation with reuse detection, invitations, password reset, bootstrap admin; admin sign-in, account and team screens
- [ ] Identity follow-ups: role editing and recovery-code regeneration screens
- [x] Audit module (docs → code): action catalogue with outcomes, search with actor names, entity history links, CSV export, enforcement tests
- [x] Notifications (docs → code): event catalogue, deliveries, dispatcher, Zoho SMTP sender, Mailpit locally, inbox and bell, preferences, Web Push sender and device opt-in, delivery log
- [ ] Notifications follow-ups: template editing in the admin (1.4), retention clean-up job
- [x] Packages: `ui` (brand tokens, shared header/footer with cross-app nav, environment badge), `web-security`, `site-config`
- [ ] Packages still to add: consent banner, `api-client` codegen (with the first module's endpoints), `ethiopian-calendar`, `seo`
- [x] App scaffolds `web`, `shop`, `media`, `admin`: `[locale]` routing in `proxy.ts`, CSP ([ADR 0013](architecture/decisions/0013-csp-and-rendering.md)), `/health`, `manifest.ts`, `sw.js`, fonts, sitemap/robots per host
- [x] Environments dev/test/prod per [Environments](standards/environments.md): `.env.example`, `.env.production.example`, `LW_ENVIRONMENT` badge
- [x] Docker: three Dockerfiles (plus the migrator target), `docker-compose.yml` (Postgres, Mailpit local mailbox, API, worker, four apps), `docker-compose.prod.yml`
- [x] CI: api, web, security, docs-check jobs; image matrix to GHCR; deploy workflow; Dependabot; CodeQL
- [ ] Push the repository and run CI on GitHub for the first time; register the runners and fill the `test` environment's `DEPLOY_DIR` and `ENV_FILE`
- [ ] Test environment hosts on the test server (DNS done 2026-12-05): `test.`, `portal-test.`, `shop-test.`, `media-test.`, `files-test.`; no public API — password on the public sites, `noindex`, TEST badge
- [ ] Wireframes: tours home, tour list, tour detail, booking, admin shell

### 1.2 Media, Catalog, Content — weeks 3–5
- [x] Media module: upload checks, EXIF/GPS strip, variants (AVIF, WebP, JPEG), blur placeholder, alt text per locale, R2 storage (RustFS locally), admin library
- [x] `scripts/import-resources`: HEIC → JPEG, upload by source folder, tag festival/destination/product, write a manifest (2026-11-30)
- [x] Catalog module: destinations, attractions, tours, itinerary days, inclusions/exclusions, price tiers, departures, FAQs, festivals, SEO fields, translations, slug history (2026-11-30)
- [x] Content module (part 1): pages, guide pages, site settings (contacts, social links, address), redirects, per site (2026-12-01)
- [x] Seed from v1 `src/content/{en,de,fr}`; v1 URLs registered as redirects (2026-12-01: About page, settings, 21 redirects; 6 destinations and 2 tours published, 8 tour drafts for Dave)
- [x] Revalidation: outbox → worker → `POST /api/revalidate` on each public app, with a shared secret and cache tags (2026-11-30)
- [x] Admin: CRUD for all of the above with live SEO preview and title/description counters (Media and Catalog 2026-11-30; Content 2026-12-01)

### 1.3 Tours site (`apps/web`) — weeks 5–7
- [x] Home, tours list (filters: days, budget, theme, destination), tour detail (itinerary, map, price table, dates, inclusions, FAQ, reviews, sticky Book + WhatsApp) (2026-12-01: home, list with destination/theme/length/month filters, tour detail with itinerary, prices, dates, FAQ, WhatsApp booking panel and the enquiry form (en/de/fr) budget filter (in the visitor's currency), route map and reviews done)
- [x] Destinations list and detail, festivals hub and pages, custom trip builder (2026-12-01)
- [ ] About Dave and team, contact, FAQ, legal (privacy, terms, booking and cancellation, cookies) (2026-12-01: pages from Content, the contact page, privacy, cookies, website terms and FAQ (English) done; booking and cancellation terms written as a draft for Dave to confirm the charges; German and French legal texts to come)
- [x] JSON-LD builders per page type; sitemaps (pages, tours, destinations, images); hreflang + x-default; breadcrumbs; `llms.txt` listing all three public apps; robots with AI crawler policy (2026-12-01: JSON-LD, sitemap with images, hreflang, breadcrumbs, llms.txt and robots done)
- [ ] Cookie consent shared across subdomains; GA4 and pixels only after consent (2026-12-01: the sites set only the language cookie and the currency choice, which need no consent, so no banner yet; it comes with the first statistics tool)
- [x] Currency display (USD stored; EUR, GBP, ETB from the daily FX rate) (2026-12-01: header picker, euros by default in de/fr, remembered per device)
- [x] PWA: installable, offline page, static cache only; the admin as an app (shortcuts, install prompt, app badge, iOS home screen) (2026-12-05)
- [ ] `apps/shop` and `apps/media` live as "coming soon" pages with email sign-up, so the hosts exist and are linked

### 1.4 Bookings, Payments (manual), Notifications — weeks 7–9
- [x] Bookings module: enquiry, quote, booking, travellers, status history (2026-12-01; the custom trip request comes with the trip builder)
- [x] Payments module (manual, ADR 0007): payment requests computed by the server, payment instructions email, staff-recorded payments with reference, second-person confirmation above a threshold, refunds, FX rates (2026-12-01; proof photos to come)
- [x] Events wired: enquiry received, quote sent, payment instructions sent, payment recorded, booking confirmed, balance due, trip tomorrow, review request (2026-12-01; emails in en/de/fr with dates and amounts in the traveller's language)
- [ ] Admin: enquiry inbox, quote builder, booking board, "record payment" flow, payments list, notification bell, push opt-in (2026-12-01: Enquiries and Bookings tabs, booking page with quote builder, payments, travellers and history, payment instructions, overview figures, bell, payments list done; push opt-in to come)
- [ ] Booking page copy: what happens next, when payment instructions arrive, WhatsApp option

### 1.5 Hardening — weeks 9–10
- [x] Rate limits (enquiry, trip request, login), Turnstile, CORS to own origins, request size limits (2026-12-02: Turnstile on enquiry, trip builder and review forms, on when keys are set)
- [ ] Security headers test, ZAP baseline clean, Trivy clean, secrets scan clean
- [x] Observability: JSON logs, OpenTelemetry, uptime checks (each public host, a tour, enquiry, admin login), Telegram alerts (2026-12-02: OTLP export and ops metrics, server-check.sh; the Grafana account and Telegram bot are set on the servers)
- [x] Backups: nightly encrypted `pg_dump` off-site, R2 versioning, restore test documented (2026-12-02: backup now includes the key ring; off-site copy, restore, restore test and server check scripts; cron and settings in docker-and-deployment.md; setting the rclone remote and Telegram bot on the servers is left)

### 1.6 Content and launch — weeks 10–12
- [ ] 10 full tour pages and 6 destination guides with prices; 3 guide pages (days needed, how to get there, best time)
- [ ] Playwright: enquiry → quote → record deposit → confirmed; axe on every page type; Lighthouse CI thresholds met (2026-12-02: the booking flow test in `e2e/` passes against the local stack; axe and Lighthouse to come)
- [ ] Load test of tour pages and enquiry; test-environment sign-off by Dave
- [ ] Production hosts on BranaPay's production server; DNS cut-over from the v1 site; 301s verified; sitemaps submitted; IndexNow ping
- [ ] Archive the v1 `website` repo
- [ ] Release notes `docs/releases/v1.0.0.md`
- [ ] **Gate: tours site live, bookings with deposits recorded through the platform**

## 5. Phase 2 — Online shop (`apps/shop`, 10 weeks)
- [x] Shop module: categories, products, variants, stock, artisans, cart, guest checkout, orders, shipping zones and rates, shipments, export checklist (API, admin and `apps/shop`, 2026-12-04)
- [x] Checkout places the order and sends payment instructions; stock reserved for 72 h; staff record payment → order released for packing
- [x] Export compliance checklist per order in admin; itemised receipt ("new handmade item, not an antique") and packing slip, printable or saved as PDF
- [x] Order tracking page and emails for placed, shipping confirmed (final total and payment instructions), paid, shipped and delivered
- [x] Shipping at checkout is an estimate; staff confirm the day's postal rate on each order before the customer is asked to pay
- [ ] DHL Express quote API (rates at checkout); EMS and local courier as manual rates
- [ ] `Product` JSON-LD (done; `OfferShippingDetails` and `MerchantReturnPolicy` to add); Google Merchant Center and Meta catalogue feeds generated nightly
- [ ] Cross-links: tour pages show related products, products link their place of origin
- [ ] **Gate: first international order paid, shipped and delivered**

## 6. Phase 3 — Media and reach (`apps/media`)
- [ ] Content module (part 2): stories, video stories (YouTube embed + transcript), galleries, media kit with audience figures, partnership enquiry
- [ ] Amharic and Italian locales; human-edited translations (AI drafts only if ADR 0011 is taken up)
- [ ] Newsletter with sequences: enquiry follow-up, pre-trip guide, post-trip review, abandoned cart
- [ ] GetYourGuide, Viator, TripAdvisor listings
- [ ] WhatsApp Business Platform sender for booking and order updates

## 7. Phase 4 — Scale
- [ ] Global payment gateway: new ADR, `Providers.<Gateway>` adapter, hosted checkout, verified webhooks, reconciliation worker (may start earlier once chosen)
- [ ] AI trip planner answering from our own tour and guide content, handing off to WhatsApp or a trip request
- [ ] Partner links for agencies and hotels; creator affiliate links; referral and loyalty codes

## 8. Working method
- **Per module, in order:** (0) complete `docs/modules/<code>/` from the template and review it, (1) entities, configuration, migration, (2) command and query handlers with audit and outbox, (3) endpoints and OpenAPI, (4) unit, integration and architecture tests, (5) admin feature, (6) public pages with the SEO checklist, (7) notification events and templates, (8) `changelog.md` and the module status in `docs/README.md`. See [Module development standard](standards/module-development-standard.md).
- **Docs are part of every change:** a system-wide choice made during implementation gets an ADR (or a dated revision); a module change updates its docs in the same pull request. CI enforces the module rule.
- **Branches:** feature branches into `dev`; `dev` fast-forwards to `staging` (test server) and `master` (production, approval required). See [Git workflow](standards/git-workflow.md).
- **Definition of done:** see [Testing and quality gates](standards/testing-and-quality.md).

## 9. Team and running cost
- Senior .NET developer (tech lead), Next.js developer, designer (half time), Dave (product owner and content), content writer and social editor from Phase 0.
- Hosting shares BranaPay's servers, so the added cost is mainly R2, Cloudflare, Zoho Mail seats, monitoring and the domain (roughly USD 15–60 per month at launch), plus shipping, which the buyer pays at checkout.

## 10. Risks

| Risk | Mitigation |
|---|---|
| Prices and policies not ready | Tours without price tiers launch as enquiry-only; deposits switch on per tour |
| Manual payments slow conversion | Clear "what happens next" copy, instructions sent within a stated time, WhatsApp follow-up, payment reminders; gateway ADR as soon as one is chosen |
| Subdomains split search authority | One Domain property, one Organization `@id`, strong cross-links (ADR 0006); review after six months |
| Shared servers with BranaPay | Separate compose project, ports, `.env` and nginx sites; resource limits per container; deploys never touch the other stack |
| Export rules for religious items | Confirm with a customs broker before Phase 2; never sell old-looking items; clearance step blocks dispatch |
| Content in four languages drifts | Translation status per field; only reviewed translations published; hreflang only for complete pages |
