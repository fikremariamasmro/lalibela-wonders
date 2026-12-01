# Data Model

Tables live in the Postgres schema `content`. As in Catalog, language-neutral columns are plain columns and each
record's texts are one `translations` jsonb column keyed by locale ([ADR 0005](../../architecture/decisions/0005-i18n.md)).

## Translations column
```json
{
  "en": { "status": "reviewed", "reviewedAtUtc": "2026-12-01T09:00:00Z", "title": "How many days do you need in Lalibela?",
          "summary": "…", "answer": "Two full days see the eleven churches without rushing; three add Asheten Maryam or Yemrehanna Kristos.",
          "body": "…", "seoTitle": "…", "seoDescription": "…" },
  "de": { "status": "draft", "title": "…" }
}
```
- Pages: `status`, `reviewedAtUtc`, `title`, `summary`, `answer` (guides), `body`, `seoTitle`, `seoDescription`. FAQs: `question`, `answer`. Site settings: `tagline`, `hoursNote`. Absent fields aren't stored.
- `body` is Markdown limited to headings, paragraphs, lists, tables, bold, italic, `code` and links, rendered and sanitised on the site; raw HTML is dropped.
- Length limits (checked by the API): title 120; summary 300; answer 300; body 30,000; `seoTitle` 70; `seoDescription` 170; FAQ question 200 and answer 2,000, at most 30 per page; tagline 160; hours note 200.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `pages` | Pages of the three sites | PK `id` (uuid v7). `site` (`travel`, `shop`, `news`), `kind` (`standard`, `faq`, `legal`, `guide`), `key` (nullable, ≤ 40), `cover_image_id`, `placement` (`header`, `footer`, `none`), `sort_order`, `status` (`draft`, `published`, `archived`), `translations`, `published_at_utc`, standard columns. Unique `(site, key)` where `key` is not null. Check: `guide` only on `travel`. |
| `page_faqs` | Questions on a page | PK `id`. FK `page_id` (cascade). `position`, `translations` (question, answer) |
| `page_links` | Tours and destinations a guide leads to | PK `(page_id, entity_type, entity_id)`. `entity_type` (`tour`, `destination`), `position` |
| `page_slugs` | Addresses, current and former | PK `id`. `page_id`, `site`, `locale`, `slug` ≤ 80, `is_current`, `created_at_utc`. Unique `(site, locale, slug)`; unique `(page_id, locale)` where `is_current`. |
| `site_settings` | How each site's business is reached | PK `site`. `business_name` ≤ 120, `legal_name` ≤ 160, `phone` and `whatsapp` (E.164, ≤ 16), `email` ≤ 254, `street` ≤ 160, `town` ≤ 80, `region` ≤ 80, `country` (ISO 3166-1 alpha-2), `postal_code` ≤ 20, `latitude`/`longitude` (numeric 9,6), `opening_hours` (jsonb: day → `{ opens, closes }` in local time, or absent when closed), `social` (jsonb: network → https URL), `translations` (tagline, hoursNote), standard columns. One row per site, made by the migration. |
| `redirects` | Moved addresses | PK `id`. `site`, `from_path` ≤ 300 (lower case, no trailing slash), `to` ≤ 500, `status_code` (301, 302), `source` (`manual`, `v1`), `note` ≤ 200, standard columns. Unique `(site, from_path)`. |

Standard columns: `created_at_utc`, `updated_at_utc`, `row_version` (`xmin` concurrency token).

## Indexing
- `pages(site, status)` for the public lists; `pages(site, kind)` for the admin's filters
- `page_slugs(site, locale, slug)` unique, the public lookup by address
- `redirects(site, from_path)` unique, the lookup of an unknown path

## Personal data
None: business contact details are the business's, published on purpose.
