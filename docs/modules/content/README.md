# Content

## Purpose
Everything editorial that isn't a tour, a destination, a festival or a product: the pages each site needs
(about, contact, FAQ, legal), answer-first guide pages, each site's settings (how to reach the business, social
links, address) and redirects. Stories, the media kit and the newsletter follow in Phase 3.

## Scope
In scope (part 1, Phase 1.2):
- **Pages** per site: standard pages (about, contact), the FAQ page, legal pages (privacy, terms, booking and cancellation, cookies), and guide pages ("How many days in Lalibela?", "How to get to Lalibela", "Best time to visit") with a short answer first, a body and questions
- **Site settings** per site: business name, phone, WhatsApp, email, address and map point, opening hours, social links: one source for every page, the footer and JSON-LD
- **Redirects** per site: v1 addresses and moved pages, answered with a 301
- Seeding from v1 (`website/src/content/{en,de,fr}`): the About page and the v1 addresses as redirects

Later (Phase 3): stories (articles, video stories with transcripts), media kit with audience figures, newsletter subscribers and sequences.

Out of scope: tours, destinations, festivals (Catalog); products (Shop); images (Media); reviews (Phase 1.3).

## Sites
Tours, shop and stories are separate businesses on their own domains. Every page, every settings record and every
redirect belongs to one **site**, the same values as Media's scope:

| Site | Public app | Admin module |
|---|---|---|
| `travel` | `apps/web` (lalibelawonderstours.com) | Tours & Travel |
| `shop` | `apps/shop` (shop.) | Shop |
| `news` | `apps/media` (media.) | News & Stories |

A site never shows another site's pages or settings. Guide pages are the tours site's (they answer travellers'
questions and lead to tours).

## Ownership
- Module code: `content` · API: `api/src/LalibelaWonders.Modules.Content` · Admin: each module's **Pages** and **Settings** tabs (`apps/admin/src/components/content`) · Public: `apps/web`, `apps/shop`, `apps/media` · Schema: `content`
- Phase: 1.2 (pages, guides, settings, redirects), 3 (stories, media kit, newsletter) · Status: part 1 built (2026-12-01); the public sites show it from Phase 1.3

## Module Rules
- Texts per locale with a review status, as in Catalog ([ADR 0005](../../architecture/decisions/0005-i18n.md)): a locale shows on the site only when reviewed.
- Images come from Media through `IMediaLookup`, and only the site's own (`scope` = site).
- Related tours and destinations are checked through Catalog's public lookup; unpublished ones are left out of public responses.
- Every change is audited; every change a site shows revalidates that site's cache tags.

## Documents
[Domain model](domain-model.md) · [Data model](data-model.md) · [API reference](api-reference.md) · [Permissions](permissions.md) · [Workflows](workflows.md) · [Changelog](changelog.md)
