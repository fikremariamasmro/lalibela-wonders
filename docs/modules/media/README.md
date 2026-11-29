# Media

## Purpose
Stores every photo and short clip once, in the sizes each device needs, with alt text in every
language, so editors can attach images to tours, destinations, products and stories without a developer.

## Scope
In scope:
- Upload with type sniffing, size limits, re-encoding, EXIF/GPS stripping
- Variants (AVIF, WebP, JPEG fallback; 320–2048 px), blur placeholder, dominant colour
- Alt text and captions per locale, credits, tags; galleries; YouTube video embeds with transcripts
- One-time import of the resource library ([Media pipeline](../../standards/media-pipeline.md))

Out of scope:
- Deciding where an image appears (owning modules attach asset ids)

## Ownership
- Module code: `media` · API: `api/src/LalibelaWonders.Modules.Media` · Admin: `apps/admin/src/features/media` · Schema: `media` · Storage: Cloudflare R2
- Phase: 1.2 · Status: planned

## Key entities
MediaAsset, MediaVariant, MediaText (alt/caption per locale), MediaTag, Gallery, GalleryItem, VideoEmbed.
