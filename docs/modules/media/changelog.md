# Changelog

## Unreleased
- 2026-12-01: Images belong to a business (`scope`: travel, shop, news; required at upload; migration `AddMediaScope` puts product photos in shop and the rest in travel). Duplicates are per business. The admin's shared Media library is replaced by a Photos tab in each module, showing only that business's images; `/media` links redirect. The library uses the shared table with numbered pages (`page`, `pageSize`, `sort`, and `total` on every list).
- 2026-11-29: Full module documentation (domain, data, API, permissions, workflows); ADR 0014 (libvips, S3-compatible storage, RustFS locally).
- 2026-11-30: Module built (Phase 1.2).
  - Shared: `IObjectStorage`, `IMediaLookup` with `MediaImage` and `MediaSource`, `Locales`, 413 and 415 results.
  - `LalibelaWonders.Storage.S3`: one adapter for R2 and RustFS (AWSSDK.S3 with R2's checksum and signing settings); creates the bucket and its `v/*` public-read policy locally only (`Storage:CreateBucket`, refused outside development).
  - API: upload with content sniffing, HEIC/GIF/SVG refused with their own messages, 20 MB and 60 MP limits, EXIF and GPS stripped, orientation applied, sRGB; duplicates by content hash; library with search, tag, status, needs-alt and archived filters; texts per locale with optimistic concurrency; archive, restore, reprocess; tags in use.
  - Worker: `media.asset.uploaded` handler makes AVIF, WebP and JPEG (PNG when transparent) at up to six widths, a placeholder and the average colour. An image that can't be decoded fails at once; other errors are retried, and the last attempt marks the asset failed.
  - Admin: Media library (upload with per-file progress, filters, grid) and image page (preview, sizes, texts in English, German and French with counters, credit, tags, archive, restore, reprocess, history link).
  - CSP: the three image hosts are fixed in `@lalibela/web-security` (`IMAGE_ORIGINS`) and listed in every app's `img-src`. The admin accepts upload bodies up to 21 MB in `proxy.ts`.
  - Tests: unit (sniffing, GPS removal on a hand-built EXIF block, orientation, transparency, variant widths, tags, file names); 7 integration tests against Postgres and a real RustFS (permissions per role, stripping and public immutable variants, originals private, duplicates, refusals with their statuses, texts and conflicts, filters and archive, reprocessing).
- 2026-11-30: `media.asset.changed` staged on text and credit changes and on reprocessed sizes; revalidates the `images` tag. The image picker is in the Catalog editor.
- Not yet: clean-up of old revisions' files; AI alt-text suggestions (ADR 0011, deferred).
