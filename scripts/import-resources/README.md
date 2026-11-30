# import-resources

One-time import of the resource library and v1's images into Media, through the API, so every
image gets the same checks, stripping and sizes as an upload in the admin
([Media pipeline](../../docs/standards/media-pipeline.md#one-time-import-of-the-resource-library)).
It reads the source folders and never writes into them.

## Run
```sh
read -rs LW_IMPORT_PASSWORD && export LW_IMPORT_PASSWORD   # not in shell history
pnpm --filter @lalibela/import-resources run import \
  --api https://api.staging.lalibelawonderstours.com \
  --email dave@lalibelawonderstours.com \
  --resource ../resource --v1 ../website/public
```
- The account needs `media.asset.manage` (Editor, ShopManager or Admin) and asks for its two-factor
  code once; the run stays signed in by refreshing. `LW_IMPORT_TOTP_SECRET` makes the code itself
  (a local stack only: never put a real account's secret in an environment variable).
- `--dry-run` lists every file, its tags and whether it is converted, without signing in.
- `--only library:images/axum` imports one folder; `--retry-refused` tries refused files again.

## What it does
- HEIC (109 files) is decoded here (`heic-decode`, libheif in WebAssembly) and sent as a JPEG,
  quality 92 (lower only if it would pass 20 MB), with no metadata. The server can't decode HEIC.
- Other files are sent as they are; the API strips their metadata.
- Tags come from the folder (`lib.mjs`): festivals (`genna`, `timket`), destinations (`axum`,
  `gonder`, `lake-tana`, `omo-valley`, `simien-mountains`), `product`; v1 files also `v1` and the
  place in their name (`Omo/ErtaAle.jpg` is `afar-region`). Every file is tagged `import`. A folder
  not in the list is reported and skipped.
- No alt text is set: the library's "Needs alt text" filter lists them for Dave.

## The manifest
`manifests/<api host>.json` (not committed: ids differ per environment) maps each file to its
asset: `library:images/axum/IMG_0001.HEIC` and `v1:/resource/Tours/Lalibela.jpg` (v1's JSON names
images by that path, so the v1 seed looks them up here). Each entry keeps the file's sha256, so a
re-run skips files already done and imports a file that changed. It is saved after every file, so
an interrupted run loses nothing; the API's duplicate check catches the rest.

## Time
Converting takes a few seconds per HEIC file and uploading less; the worker then makes each image's
sizes (about 19 s each), so the library fills in over an hour or so after the script finishes.
