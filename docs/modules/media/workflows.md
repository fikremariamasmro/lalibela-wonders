# Workflows

## Upload
1. An editor opens **Media** and drops one or more photos (the admin uploads them one by one, showing progress per file).
2. The admin's server streams each file to `POST /api/v1/media/assets` with the editor's token.
3. The API hashes the bytes. If an asset of the same business (`scope`) with that hash exists, it answers with it (`duplicate: true`), and nothing else happens.
4. It checks the first bytes for JPEG, PNG, WebP or AVIF, reads the header for size and pixel limits, then decodes. It applies the orientation, converts to sRGB, drops all metadata, and re-encodes the original.
5. It stores the original under `originals/<id>.<ext>`, adds the asset (`processing`) and its English alt text, and writes the audit row `media.asset.uploaded`. The outbox message `media.asset.uploaded` goes in the same save.
6. The worker's handler makes every variant and the placeholder, stores them, records them, and marks the asset `ready`.
7. If processing fails after the outbox retries, the asset is marked `failed` with the reason. **Reprocess** tries again.

## Describe
1. The editor opens an asset and writes alt text (what the photo shows, for someone who can't see it) and an optional caption, in English, then German and French. They also add the credit and tags.
2. Save sends the asset's version. A stale version means someone else saved first (409), and the editor reloads.
3. Audit row `media.asset.updated` with the changed locales and fields. When a text or the credit changed, `media.asset.changed` is staged too, and the worker revalidates the `images` tag. Remade sizes (reprocessing) stage it as well.

## Archive and restore
- Archive hides the asset from the library and the picker. Pages that already use it keep showing it. Audit `media.asset.archived` / `media.asset.restored`.

## Reprocess
- Increments the revision, sets `processing`, and stages `media.asset.uploaded`. The old revision's files stay until the new ones are ready; then the old revision's variant rows are removed. The old files are kept until the clean-up job, which comes with retention. Audit `media.asset.reprocessed`.

## Import of the resource library
`scripts/import-resources` (see [Media pipeline](../../standards/media-pipeline.md)) signs in as a
staff user, converts HEIC to JPEG on the developer's machine, and uploads each file through the same
endpoint, with tags from the source folder. It records source path → asset id in a manifest per environment. A re-run
skips files already in the manifest (unchanged sha256), and the content hash catches the rest.

## Notifications raised

| Event code | Audience | Channels |
|---|---|---|
| none | | |

A failed image shows in the library's "Failed" filter. It isn't worth an email.

## Acceptance Criteria
- A JPEG with GPS EXIF is stored without any EXIF (integration test reads the stored original back).
- A rotated phone photo (EXIF orientation 6) is stored upright with swapped width and height.
- HEIC, SVG, GIF, a renamed text file, an oversize file and a pixel bomb are refused with the right status.
- A duplicate upload returns the first asset.
- Variants exist for each width up to the original's, in each format, with the immutable cache header.
- Without `media.asset.manage` uploads and edits answer 403; without `media.asset.view` the library answers 403.
- Every command writes its audit row; a stale edit answers 409.
