# Data Model

Tables live in the Postgres schema `media`. Files live in object storage ([ADR 0014](../../architecture/decisions/0014-images-and-object-storage.md)).

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `media.assets` | One image | PK `id` (uuid v7). `status` (`processing`, `ready`, `failed`). `scope` (`travel`, `shop`, `news`). `content_hash` (sha256 of the uploaded bytes, hex), unique per `scope`. `original_name` ≤ 255, `content_type`, `width`, `height`, `has_alpha`, `color` (`#rrggbb`), `placeholder` (data URI ≤ 2000), `credit` ≤ 200, `tags` (text[]), `revision` (int), `failure` ≤ 500, `archived_at_utc`, `uploaded_by`, standard columns |
| `media.variants` | Stored sizes and formats | PK `id`. FK `asset_id` (cascade). `revision`, `format`, `width`, `height`, `bytes`, `storage_key` ≤ 300. Unique `(asset_id, revision, format, width)`. |
| `media.texts` | Alt text and caption per locale | PK `(asset_id, locale)`. `alt` ≤ 250, `caption` ≤ 500. |

Standard columns: `created_at_utc`, `updated_at_utc`, `row_version` (Postgres `xmin` as the concurrency token).

## Indexing
- `assets(scope, content_hash)` unique: duplicates per business
- `assets(created_at_utc desc)` through the uuid v7 key, for the library's newest-first list
- `assets(status)` for "processing" and "failed" filters
- GIN on `assets(tags)` for tag filters
- `texts` is searched with `ILIKE` on alt and caption, together with `original_name`. That is enough for a library of a few thousand images.

## Storage
- A `files` volume per environment (`files_dev` locally), shared by the API and the worker ([ADR 0014](../../architecture/decisions/0014-images-and-object-storage.md)). Variants are public; originals sit under `originals/`, which the files host never serves (it answers `v/*` only).
- `backup.sh` mirrors the volume (new files only) and the nightly backup copies the mirror off-site, so every original survives and every variant can be regenerated.

## Personal data
- EXIF, GPS, camera serial numbers and other metadata are removed before anything is stored.
- `uploaded_by` is a staff user id. Photos of identifiable people need their consent; that is an editorial rule in the [brand guideline](../../standards/brand-guideline.md), not enforced in code.
