# Workflows

## Write a page
1. In a module (for example Tours & Travel › Pages), an Editor chooses **New page**, picks the kind and writes the English title. The slug is suggested.
2. They write the summary, body (and for a guide the answer, questions and the tours and destinations it leads to), pick a cover from the module's Photos, and save as draft. The SEO preview shows the title and description as a search result, with counters.
3. They mark English reviewed. German and French follow the same way; until they're reviewed the page shows only in English and doesn't claim them in `hreflang`.
4. **Publish** lists what is missing, if anything. Published, the site's `pages:<site>`, `page:<id>` and `sitemap` tags are revalidated and the page is live on that site only.
5. Audit: `content.page.created`, `content.page.changed`, `content.page.translation_saved`, `content.page.published`, `content.page.unpublished`, `content.page.archived`, `content.page.restored`.

## Change a slug
Saving a new slug on a published page keeps the old one as a former slug; the old address answers 301 to the new one. Audit `content.page.slug_changed`.

## Site settings
In a module's **Settings** tab, an Admin changes the business name, phone, WhatsApp, email, address, map point, hours and social links. Saved, `settings:<site>` is revalidated: the footer, contact page and JSON-LD of that site follow. Audit `content.settings.changed` with the changed fields.

## Redirects
- In a module's Settings › Redirects, an Admin adds a redirect: from path, to, 301 or 302. Chains are refused or re-pointed (domain model). Audit `content.redirect.created`, `.changed`, `.deleted`.
- A site that doesn't know a path asks `redirects/resolve` before its 404; a hit answers 301 (or 302) to the target.

## Seeding from v1
`scripts/import-content` (run once per environment, re-runnable; an Admin signs in):
1. Reads `website/src/content/{en,de,fr}` (read-only).
2. Creates and publishes the travel site's About page from `about.json` (key `about`): English reviewed, German and French draft for a read-through. Fills in the travel site's settings where they are still empty: business name, phone and WhatsApp from `common.json`, Lalibela, Amhara, ET, the footer line as tagline, and the business email when given with `--public-email`.
3. Registers the v1 addresses as redirects with `source: v1`: `/about` → `/en/about-us`, `/contact` → `/en/contact`, `/book` → `/en/contact`, `/tours` → `/en/tours`, `/destinations` → `/en/destinations`, and `/tours/<slug>`, `/destinations/<slug>` → the matching published catalog record's English address, where one exists, else to its list.
4. A second run changes nothing it made: an existing About page and filled settings are left alone; a v1 redirect is re-pointed when the tour or destination it should lead to has since been published (or back to the list when it no longer is).

## Notifications raised
None.

## Acceptance Criteria
- A page shows only on its own site, only when published, and only in reviewed locales; others fall back to English.
- A guide can't be published without an answer, a cover with alt text and a published tour or destination.
- Keyed pages (about, contact, faq, privacy, terms, booking-terms, cookies) can't be archived and are found by key.
- A former slug and a redirect answer 301; a redirect chain can't be made; a redirect can't point outside our three domains.
- Settings changes show on that site's pages after revalidation, and nowhere else.
- Every change is audited; permissions as in [Permissions](permissions.md).
