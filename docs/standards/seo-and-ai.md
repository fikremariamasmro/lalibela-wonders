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
| Shop category, all pieces | `CollectionPage` + `ItemList` of the pieces shown, `isPartOf` the shop's `WebSite` |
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
- Only production's public sites are indexable (`indexable()` in `@lalibela/web-security`, from `LW_ENVIRONMENT`).
  Everywhere else, and always on the admin, the page says `noindex`, `robots.txt` disallows everything and the shared
  proxy (`packages/site-config/src/proxy.ts`) sends `X-Robots-Tag: noindex, nofollow` on every response.
- Test's public sites are also behind a name and password (`nginx-sites.sh --basic-auth`), so a stray link can't
  get them crawled. Give the checks the password as `PREVIEW_AUTH=name:password` (`headers.sh`; `backup.env` for
  `server-check.sh`).
- `noindex` also on cart, checkout, payment return pages, search results and filter combinations.
- `robots.ts` points to the sitemap; sitemaps are rebuilt on publish (revalidation).
- **IndexNow** (Bing, Yandex, Seznam, Naver and the others that share it), production only:
  - `INDEXNOW_KEY` (32 hex characters, `openssl rand -hex 16`) in the environment's `.env`; empty turns it off.
  - The web, shop and media sites serve it at `/indexnow-key.txt` (404 when empty).
  - The worker's `seo.indexnow` job (`IndexNowJob` in `LalibelaWonders.Senders.Revalidation`) reads the three
    sitemaps every 30 minutes over the internal network and sends addresses that are new or have a newer `lastmod`,
    one request per host. It remembers the sitemaps in memory, so its first run after a restart only takes note;
    if any sitemap can't be read it skips the run, and a failed send is retried next time.
  - At launch, send everything once: `bash scripts/seo/indexnow-submit.sh` from the production deploy directory.
- Google doesn't use IndexNow: verify the domain in Search Console and submit each host's sitemap there; Bing
  Webmaster Tools can import from Search Console.

## AI assistants
- **Let them in.** `robots.ts` allows Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User,
  PerplexityBot, ClaudeBot, Claude-SearchBot, Applebot; training crawlers (GPTBot,
  Google-Extended, CCBot) allowed by default (being known to models is the goal). Check that
  Cloudflare's AI-crawler blocking is off for these.
- **`/llms.txt`** generated from published content (BranaPay route pattern): what the business is,
  key tours, guides, contact. The shop's lists how buying and shipping work (staff confirm the postage before
  payment), each kind of craft, every piece in stock with its price, and the makers; the tours site's links to it.
- **Answer-ready guide pages:** a direct two-sentence answer first, then detail, then FAQ; every
  time-sensitive page shows "Updated <date>". Priority guides are listed in the implementation plan.
- **One entity everywhere:** same name, phone, address, logo and founder across site and profiles.
- **Transcripts** for every video so assistants can read what Dave says.

## Performance (part of SEO)
Core Web Vitals pass on mobile; see the budget in [System architecture](../architecture/system-architecture.md#performance-budget).
