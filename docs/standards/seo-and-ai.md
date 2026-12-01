# SEO and AI Indexing Standard

SEO is a platform feature, built into every page type from day one. CI fails a page type that is
missing any item in the checklist.

## Page checklist (every public page type)
- [ ] Server-rendered HTML with the full content; nothing important appears only after JS
- [ ] Unique `<title>` (≈55–60 chars) and meta description (≈150–160 chars), editable in admin
- [ ] Self-referencing canonical on the canonical host; `hreflang` for each complete locale + `x-default`
- [ ] One `<h1>`; headings in order; breadcrumbs (visible + `BreadcrumbList`)
- [ ] JSON-LD from `packages/seo` built from the same data as the page
- [ ] Open Graph and Twitter card with a real 1200×630 photo, not the logo
- [ ] Listed in the right sitemap; images in the image sitemap
- [ ] Internal links: tour ↔ destinations ↔ festivals ↔ guides, and to the other sites only in content; every page leads to Book, Buy, Contact or WhatsApp
- [ ] FAQ block (3–5 questions) where it answers real questions; `FAQPage` markup
- [ ] Passes Rich Results Test and the schema.org validator; Lighthouse SEO 100

## Structured data by page type

| Page | Types |
|---|---|
| Every page | `Organization` + `TravelAgency` + `LocalBusiness` (one `@id`), `WebSite`, `BreadcrumbList` |
| Home | `WebSite` with `SearchAction` |
| Tour | `TouristTrip` + `Product` with `Offer`/`AggregateOffer` (price tiers), `itinerary` as `ItemList` of `TouristAttraction`, `FAQPage` |
| Festival departure | `Event` with `offers`, `location`, `startDate`, `endDate` |
| Destination | `TouristDestination`, `includesAttraction` (`TouristAttraction` with `geo`) |
| Product (Phase 2) | `Product`, `Offer`, `OfferShippingDetails`, `MerchantReturnPolicy`, `Brand` |
| Shop category | `CollectionPage` + `ItemList` |
| Story | `Article`/`BlogPosting`, `VideoObject`, `Person` author |
| About | `AboutPage`, `Person` (Dave: `jobTitle`, `knowsLanguage`, `sameAs`) |
| Reviews | `Review`/`AggregateRating` only on tours and products, only for reviews collected on our site |

Organization `sameAs` lists every social profile; name, phone and address match Google
Business Profile exactly (from site settings, one source).

## URLs
- Apex: `/<locale>/tours/<slug>`, `/<locale>/destinations/<slug>`, `/<locale>/festivals/<slug>`, `/<locale>/guides/<slug>`.
- `shop.`: `/<locale>/c/<category>`, `/<locale>/p/<slug>`.
- `media.`: `/<locale>/stories/<slug>`, `/<locale>/videos/<slug>`, `/<locale>/galleries/<slug>`.
- Lowercase, hyphenated, descriptive (`4-day-lalibela-rock-hewn-churches`). A slug change writes a 301 automatically.
- Each app canonicalizes to its own host; `www.` and `lalibelawonders.com` 301 to the apex.

## Subdomains ([ADR 0006](../architecture/decisions/0006-subdomain-apps.md))
- One Search Console **Domain** property (DNS-verified) plus each host's sitemap submitted.
- Same `Organization` JSON-LD with `@id` `https://lalibelawonderstours.com/#organization` on every host; shop and media pages reference it.
- Cross-links only in content (a tour page mentioning a product, a story leading to a tour); the header and footer link only to their own site, because the three are separate businesses.
- Each host has its own `robots.txt`, `sitemap.xml` and `llms.txt`; the apex `llms.txt` also lists the key shop and media pages.

## Index control
- `noindex` on staging, admin, cart, checkout, payment return pages, search results and filter
  combinations. Non-production deployments are `noindex` via the deployment badge and send
  `X-Robots-Tag: noindex`.
- `robots.ts` points to the sitemap index; sitemaps split by type and rebuilt on publish.
- IndexNow pinged by the worker on publish (production only); Search Console and Bing Webmaster verified.

## AI assistants
- **Let them in.** `robots.ts` allows Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User,
  PerplexityBot, ClaudeBot, Claude-SearchBot, Applebot; training crawlers (GPTBot,
  Google-Extended, CCBot) allowed by default (being known to models is the goal). Check that
  Cloudflare's AI-crawler blocking is off for these.
- **`/llms.txt`** generated from published content (BranaPay route pattern): what the business is,
  key tours, guides, contact.
- **Answer-ready guide pages:** a direct two-sentence answer first, then detail, then FAQ; every
  time-sensitive page shows "Updated <date>". Priority guides are listed in the implementation plan.
- **One entity everywhere:** same name, phone, address, logo and founder across site and profiles.
- **Transcripts** for every video so assistants can read what Dave says.

## Performance (part of SEO)
Core Web Vitals pass on mobile; see the budget in [System architecture](../architecture/system-architecture.md#performance-budget).
