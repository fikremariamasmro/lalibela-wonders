# Media Pipeline Standard

## Upload (admin → Media module)
1. Staff upload one or many files: JPEG, PNG, WebP or AVIF, up to 20 MB and 60 megapixels each.
   HEIC is refused ([ADR 0014](../architecture/decisions/0014-images-and-object-storage.md)). The
   admin's picker doesn't list it, so iPhones send JPEG. Video comes with Stories (Phase 3).
2. API sniffs the real type from content, refuses anything else.
3. Original is decoded, **EXIF and GPS stripped** (phone photos carry the shooter's location),
   orientation applied, converted to sRGB, re-encoded, stored under `originals/<assetId>/<revision>`.
4. Worker generates variants: AVIF and WebP (and JPEG fallback, or PNG for transparent images) at
   widths 320, 640, 960, 1280, 1600, 2048 (never wider than the original), plus a tiny blur placeholder
   (base64) and dominant colour; dimensions recorded. Keys `v/<assetId>/<revision>/<width>.<ext>`.
   Rules in detail: [Media domain model](../modules/media/domain-model.md).
5. Staff add alt text per locale (AI may suggest, ADR 0011), a caption, credit, and tags
   (destination, attraction, festival, product).
6. Assets are attached to tours, destinations, products and stories by id; ordering and the
   cover image are set per attachment.

Variants are immutable and served with `Cache-Control: public, max-age=31536000, immutable`
through Cloudflare (`img.lalibelawonderstours.com`; `img.staging.` on test; MinIO on
`http://localhost:7208` locally). Pages render a `<picture>` from the stored variants
(`@lalibela/ui` `ResponsiveImage`) instead of resizing on the Next.js server. The three image hosts
are fixed names in `@lalibela/site-config` and listed in every app's `img-src`.

Video is hosted on YouTube and embedded (privacy-enhanced `youtube-nocookie.com`, facade until
clicked); only short muted loops are stored in R2.

## One-time import of the resource library
`scripts/import-resources/` (Node: `heic-decode` for HEIC, `sharp` for JPEG encoding) reads
`resource/` from a path argument and never writes into it. It runs on a developer machine
against any environment's API, signed in as a staff user with `media.asset.manage`.

| Source folder | Files | Imported as |
|---|---|---|
| `images/Christmas-Celebration` | 27 | Festival: Genna |
| `images/Epiphany` | 37 | Festival: Timket |
| `images/axum` | 58 | Destination: Axum |
| `images/Gonder`, `Lake-Tana`, `Omo-Tribes`, `Simien-Mountain` | 19 | Destinations |
| `products` | 83 | Product drafts (one asset each, grouped by staff later) |
| v1 `public/resource/**` | 31 | Destinations and tours, per v1 JSON references |

Steps: convert HEIC → high-quality JPEG in a scratch folder, strip metadata, upload through the
API (so the same checks and variants apply), write `import-manifest.json` (source path → asset
id) so a re-run skips done files. Products are created as **drafts** with no price; Dave fills
price, size, material, weight and the "new handmade, not antique" statement before publishing.

Raw resource files are never committed. The repo keeps only brand assets in `apps/*/public/brand`.
