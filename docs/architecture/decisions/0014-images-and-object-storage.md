# 0014 Images are processed with libvips and stored in S3-compatible storage

**Status:** Accepted, 2026-11-29

## Context
Every tour, destination and product needs photos that load fast on Ethiopian mobile data. The
resource library is mostly iPhone HEIC files, many with GPS in their metadata. The servers are
small and shared with BranaPay, so image work must be quick and light on memory. One image must
serve test and production ([ADR 0013](0013-csp-and-rendering.md)).

## Decision
- **Processing: NetVips (libvips 8.18)** in the API and the worker, using the published native
  builds for `linux-musl-x64` (the images) and the developer's own platform. It encodes AVIF, WebP
  and JPEG, streams large images in little memory, and is MIT-licensed (libvips is LGPL, linked
  dynamically). ImageSharp can't encode AVIF, and Magick.NET is slower and heavier.
- **HEIC is not decoded on the server.** The published libvips has no HEVC decoder (patents). The
  admin's file picker doesn't list HEIC, so iPhones convert photos to JPEG when uploading.
  `scripts/import-resources` decodes the library's HEIC files on a developer machine.
- **Storage: one S3-compatible adapter** (`LalibelaWonders.Storage.S3`, AWSSDK.S3) behind Shared
  `IObjectStorage`. Test and production use Cloudflare R2 buckets (`lw-test`, `lw-prod`) served
  through Cloudflare at `img.staging.lalibelawonderstours.com` and `img.lalibelawonderstours.com`.
  The local stack runs **RustFS** (Apache-2.0, S3-compatible; MinIO stopped publishing its community images in 2025) with a public-read bucket on `http://localhost:7208`, so the
  code that talks to R2 runs on every laptop, not only on the servers.
- **R2 compatibility settings:** checksums only when required, and no streaming payload
  signatures. R2 rejects AWSSDK v4's defaults for both. The test server's smoke check uploads
  and reads back one object.
- **Image hosts in the CSP:** the public apps' static policy lists the three image origins
  (production, test, local) in `img-src`. They are fixed names in `@lalibela/site-config`, not
  per-deployment settings, so the policy stays static.
- **Assets are archived, never deleted.** Other modules attach images by id, and a deleted file
  would break a published page. Archived assets leave the library picker but stay served.

## Consequences
- The worker image carries libvips (about 20 MB). The API needs it too, to check and strip uploads.
- Variant URLs are immutable (the asset's revision is in the path), so Cloudflare and browsers cache them for a year.
- A HEIC file uploaded from a desktop browser is refused with a message to export it as JPEG.
