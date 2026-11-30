# Changelog

## Unreleased
- 2026-11-30: Built. Staff API (structure, translations, slugs with history, publishing checklist, prices, departures, festival dates and corrections), public read API with locale fallback and redirects, `public-read` rate limit, `catalog.changed` staged for revalidation, `Shared.Calendar` and `packages/ethiopian-calendar` with shared test vectors. Audit code `catalog.slug.changed` (was written `catalog.slug_changed`).
- 2026-11-30: Full module documentation (domain, data, API, permissions, workflows); ADR 0015 (Ethiopian calendar); ADR 0005 revision (translation status per record and locale).
