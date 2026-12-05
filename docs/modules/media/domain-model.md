# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| `MediaAsset` | One image | Status, original file name, content hash, width and height (after orientation), has transparency, dominant colour, blur placeholder, credit, tags, revision, archived time |
| `MediaVariant` | One stored size and format of an asset | Format (`avif`, `webp`, `jpeg`, `png`), width, height, bytes, storage key. Rebuilt whenever the asset is reprocessed. |
| `MediaText` | Alt text and caption in one locale | Locales `en`, `de`, `fr` at launch (`am`, `it` later). `en` alt text is the one others fall back to. |

## Status
`processing` (original stored, variants being made) → `ready`, or `failed` (with the reason) after
the worker's retries. Reprocessing a `ready` or `failed` asset increases its revision and goes back
to `processing`. The previous revision's files stay until the new ones are ready, so pages never
show a broken image.

## Business Rules
- **Accepted files:** JPEG, PNG, WebP and AVIF, recognised by their first bytes, not by name or browser-sent type. At most 20 MB and 60 megapixels, and at least 200 px on the short side. HEIC is refused with "Export it as JPEG first" (ADR 0014). Animated images and SVG are refused.
- **Stripping:** the original is decoded, rotated by its EXIF orientation, and re-encoded without any metadata: JPEG quality 92, or PNG if it has transparency. The colour profile is converted to sRGB. The uploaded bytes are never stored.
- **Businesses:** every asset belongs to one business, its `scope`: `travel` (tours site), `shop` or `news` (stories site), set at upload and not changed. Tours, shop and stories are separate businesses, so the admin shows each module only its own photos (Tours & Travel › Photos, Shop › Photos, News & Stories › Photos) and a module's image picker offers only its own. The engine (sizes, storage, alt text, revalidation) is the same for all three.
- **Duplicates:** an upload whose bytes hash to an existing asset of the same business returns that asset (`duplicate: true`) instead of creating a second one. This also makes the import safe to re-run.
- **Variants:** widths 320, 640, 960, 1280, 1600 and 2048, never wider than the original. An image narrower than 320 gets one variant at its own width. Each width is made in AVIF (quality 50), WebP (quality 75) and JPEG (quality 80), or PNG instead of JPEG for transparent images.
- **Placeholder:** a 16 px wide WebP as a data URI (under 1 KB), and the average colour as `#rrggbb`.
- **Alt text:** up to 250 characters, captions up to 500, credit up to 200, at most 20 tags of up to 50 characters each (lower case, `a-z0-9-`). An asset without English alt text shows as "Needs alt text" in the library. Modules refuse to publish a page whose images lack it, using `IMediaLookup`'s `hasAlt`.
- **Archive:** archived assets are hidden from the library and the picker by default, but keep being served and looked up, so pages that use them don't break. Restoring brings them back.
- **Concurrency:** edits carry the asset's version; a stale edit answers 409.

## Storage keys
- Original: `originals/<assetId>.<jpg|png>` (private: never linked from a page). One per asset; reprocessing reads it again.
- Variant: `v/<assetId>/<revision>/<width>.<avif|webp|jpg|png>`, public, `Cache-Control: public, max-age=31536000, immutable`
- Public URL: `<Storage:PublicBaseUrl>/<key>` (`https://files.lalibelawonderstours.com/v/…` in production)

## Invariants
- A `ready` asset has at least one variant in every format it promises, for its current revision.
- Width and height are those of the oriented image, so a page reserves the right space.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| Catalog, Content, Shop | Attach images by id; show them on public pages; check alt text before publishing | Shared `IMediaLookup` (implemented by Media) |
| Worker | Makes variants | Outbox `media.asset.uploaded` → Media's handler |
| Public apps | Pages showing an image are refreshed when its texts change or its sizes are remade | Outbox `media.asset.changed` → the `images` tag ([Revalidation](../../standards/revalidation.md)) |
