# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| `Page` | One page of a site | Site, kind, key (for pages the site links to itself), cover image, navigation placement, sort order, status, texts per locale, slug per locale |
| `PageFaq` | A question and answer on a FAQ or guide page | Position; question and answer per locale |
| `PageLink` | A tour or destination a guide page leads to | Catalog record type and id, position (travel site only) |
| `SiteSettings` | How a site's business is reached | One per site: names, phone, WhatsApp, email, address, map point, opening hours, social links; tagline and hours note per locale |
| `Redirect` | An old address that moved | Site, from path, to (path on the site or an address on one of our three domains), 301 or 302, source (`manual`, `v1`) |
| `Slug` | A page's address in one locale, current or former | Former slugs answer 301 to the current one |

## Kinds of page
- `standard`: about, contact and similar. Title, summary, body.
- `faq`: the site's questions page. Title, summary, an optional intro body, and questions.
- `legal`: privacy, terms, booking and cancellation, cookies. Title, body; shows "Last updated" with the date its locale was last reviewed.
- `guide` (travel site only): a traveller's question. Title (the question), **answer** (up to 300 characters, shown first and used for search snippets), body, questions, and tours and destinations it leads to.

## Keys
A page the site links to by itself has a **key**, unique per site: `about`, `contact`, `faq`, `privacy`, `terms`,
`booking-terms`, `cookies`. The footer, the cookie banner and the booking form find their page by key, so a
changed slug never breaks them. A keyed page can't be archived (it can be unpublished to draft only by an Admin).
Guides and other standard pages have no key.

## Translations
- Per locale: `status` (`missing`, `draft`, `reviewed`), title, summary, answer (guides), body, SEO title and description; questions and answers per locale on the page's FAQs. Stored as in Catalog.
- A locale shows on the site only when `reviewed`. English must be reviewed before a page can be published. Reviewing needs the title, the slug, the summary (not for legal pages), the answer (guides), the body (not for `faq`), and every question and answer in that locale.
- Adding a question moves every reviewed locale back to `draft`, as in Catalog.
- `reviewedAtUtc` per locale is kept: legal pages show it as "Last updated".

## Business Rules
### Publishing
- Status: `draft` → `published` → `archived`; archived can be restored to draft.
- A page can be published when English is reviewed. A **guide** also needs a cover image with English alt text and at least one published tour or destination it leads to.
- An archived page answers 301 to the site's home; a former slug answers 301 to the current one.

### Slugs
- As in Catalog: lower case `a-z0-9-`, at most 80 characters, suggested from the title with accents folded, unique per site and locale across pages. Words the sites use for their own routes are refused (`tours`, `destinations`, `festivals`, `shop`, `stories`, `api`, `search`, `new`, `edit`). Changing a published slug keeps the old one as a former slug.

### Site settings
- One record per site, created empty with the module. Phone and WhatsApp in E.164 (`+251921963678`); email a valid address on any domain; social links `https://` on the network's own host (facebook.com, instagram.com, tiktok.com, youtube.com, tripadvisor.com and its country domains, x.com, linkedin.com).
- The address and map point feed the tours site's `LocalBusiness` JSON-LD; the business name, phone, email and social links feed `Organization` on all three sites.
- Until the public sites read settings (Phase 1.3), the WhatsApp number shown there is the constant in `@lalibela/site-config`; then the setting replaces it.

### Redirects
- `from` is a path on the site: starts with `/`, no query or fragment, at most 300 characters, stored lower-cased without a trailing slash; unique per site. It can't be a path a published page or catalog record answers today.
- `to` is a path on the same site or an `https://` address on one of the three domains (cross-site moves); nothing else, so a redirect can never send visitors to another business's domain we don't own.
- No chains: a `to` that is itself a redirect's `from` is refused, and adding a redirect whose `from` is another redirect's `to` re-points that one. 301 by default; 302 only for a temporary move.
- A site answers a path it doesn't know by asking for its redirect before showing 404.

## Invariants
- A page, its slugs, FAQs and links belong to exactly one site; nothing crosses sites.
- At most one page per site and key; at most one current slug per page and locale.
- A published page always has reviewed English.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| Media | Cover images, only the site's own scope; alt text check before publishing | `IMediaLookup` (shared query interface) |
| Catalog | Guide pages lead to published tours and destinations; redirects mustn't hide a live catalog path | `ICatalogLookup` (shared query interface, new) |
| Audit | Every change | `db.Audit(...)` with `ContentAuditActions` |
| Revalidation | A change refreshes the site's pages | Outbox → worker → the site's `/api/revalidate` |
