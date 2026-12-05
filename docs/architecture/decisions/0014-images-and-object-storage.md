# 0014 Images are processed with libvips and kept on the server

**Status:** Accepted, 2026-11-29; storage amended 2026-12-05 (see the end)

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
- **Storage: the server's own disk** (`LalibelaWonders.Storage.Files`) behind Shared `IObjectStorage`: a Docker
  volume shared by the API and the worker, written atomically (temporary file, then moved into place). The same on
  every laptop (`files_dev`), so what runs locally is what runs on the servers.
- **The files origin** (BranaPay's pattern): the API answers the files host (`files.lalibelawonderstours.com`,
  `files-test.…`, `localhost:7208`) with `/v/…` only, and `/v/…` on no other host. Pictures go out with a type from an
  allowlist, `Cache-Control: public, max-age=31536000, immutable`, `Cross-Origin-Resource-Policy: cross-origin` so the
  sites can show them, and no `noindex` in production so they can appear in image search. Originals are never served.
- **Image hosts in the CSP:** the public apps' static policy lists the three image origins
  (production, test, local) in `img-src`. They are fixed names in `@lalibela/web-security`, not
  per-deployment settings, so the policy stays static.
- **Assets are archived, never deleted.** Other modules attach images by id, and a deleted file
  would break a published page. Archived assets leave the library picker but stay served.

## Consequences
- The worker image carries libvips (about 20 MB). The API needs it too, to check and strip uploads.
- Variant URLs are immutable (the asset's revision is in the path), so browsers cache them for a year.
- The pictures are backed up with the database: `backup.sh` keeps a mirror where only new files are copied, and the
  nightly backup copies it off-site.
- A HEIC file uploaded from a desktop browser is refused with a message to export it as JPEG.

## Amendment, 2026-12-05: the server's disk instead of Cloudflare R2
The first version stored pictures in Cloudflare R2 (S3 API, AWSSDK.S3), with RustFS standing in locally, served
through Cloudflare at `img.`. The domain's DNS stays at NameSilo, and R2 custom domains need a Cloudflare zone; the
servers are our own (on BranaPay's VPN), and BranaPay keeps its uploads on its own server too. So pictures moved to a
volume on each server, served by the API on the `files` host as BranaPay serves its files. This drops a provider,
its keys and the S3 compatibility settings, and the local stack loses its RustFS container. The trade: no CDN in front
of the pictures (each is cached by browsers for a year, and nginx compresses nothing it needn't), and backing them
up is ours to do. Existing local pictures were copied across with rclone once.
