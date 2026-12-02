# Changelog

## Unreleased
- 2026-12-02: Public links to destinations carry their map point, for the tour route map; the public sitemap carries image URLs.
- 2026-12-01: Festivals seeded by `scripts/import-catalog` (festivals.mjs): Genna and Timket published with photos; Meskel and Fasika drafts until they have a cover. English reviewed, German and French drafts to check.
- 2026-12-01: `scripts/import-catalog` seeds v1's six destinations and ten tours (see Workflows, Seeding from v1).
- 2026-11-30: Admin screens: lists with language status, editor with Structure, a tab per language (English shown beside German and French, live search-result preview, slug suggestion), Prices, Departures and festival Dates, and the publish checklist; image picker from the Media library.
- 2026-11-30: Built. Staff API (structure, translations, slugs with history, publishing checklist, prices, departures, festival dates and corrections), public read API with locale fallback and redirects, `public-read` rate limit, `catalog.changed` staged for revalidation, `Shared.Calendar` and `packages/ethiopian-calendar` with shared test vectors. Audit code `catalog.slug.changed` (was written `catalog.slug_changed`).
- 2026-11-30: Full module documentation (domain, data, API, permissions, workflows); ADR 0015 (Ethiopian calendar); ADR 0005 revision (translation status per record and locale).
