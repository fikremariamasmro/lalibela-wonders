# API Reference

Base path `/api/v1/content`. Envelopes, errors and paging as in the [API standard](../../standards/api-standard.md).
Every admin call names its site with `site` (`travel`, `shop`, `news`); a record of another site is not found.

## Admin

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/pages?site=&kind=&status=&search=` | `content.view` | Pages of a site, with status and each locale's state |
| POST | `/pages` | `content.edit` | Create: `{ site, kind, title, key? }` (English title; slug suggested) |
| GET | `/pages/{id}` | `content.view` | One page: structure, translations, slugs, FAQs, links, publish check |
| PUT | `/pages/{id}` | `content.edit` | Structure: `{ version, coverImageId, placement, sortOrder, faqs: [{ id? }], links: [{ entityType, entityId }] }` |
| PUT | `/pages/{id}/translations/{locale}` | `content.edit` | Texts and slug of one locale: `{ version, status, slug, texts, faqs: [{ id, question, answer }] }` |
| POST | `/pages/{id}/publish`, `/unpublish`, `/archive`, `/restore` | `content.publish` | Status changes, with `{ version }` |
| GET | `/pages/{id}/preview/{locale}` | `content.view` | The page as the site would show it, drafts included |
| GET | `/settings/{site}` | `content.view` | A site's settings |
| PUT | `/settings/{site}` | `content.settings.manage` | Change them, with `version` |
| GET | `/redirects?site=&search=&page=&pageSize=` | `content.view` | A site's redirects, numbered pages with `total` |
| POST | `/redirects` | `content.redirects.manage` | `{ site, from, to, statusCode?, note?, source? }` (`source: "v1"` marks the v1 import's) |
| PUT | `/redirects/{id}` | `content.redirects.manage` | Change `to`, `statusCode`, `note`, with `version` |
| DELETE | `/redirects/{id}` | `content.redirects.manage` | Remove |

## Public (no sign-in, rate-limited, cached by the apps)

| Method | Path | Purpose | Tags |
|---|---|---|---|
| GET | `/public/content/pages?site=&locale=` | Published pages with a reviewed locale: title, slug, kind, key, placement (header, footer, sitemap) | `pages:<site>` |
| GET | `/public/content/pages/{slug}?site=&locale=` | One page: texts, FAQs, linked tours and destinations (published only), cover, alternates per locale; a former slug answers `{ redirect }` | `page:<id>`, `images` |
| GET | `/public/content/settings?site=&locale=` | Contact details, address, hours, social links, tagline | `settings:<site>` |
| GET | `/public/content/redirects/resolve?site=&path=` | `{ to, statusCode }` or 404 | `redirects:<site>` |

Validation answers 400 with field errors; a stale `version` 409; a duplicate slug, key or redirect 409 with the field named.
