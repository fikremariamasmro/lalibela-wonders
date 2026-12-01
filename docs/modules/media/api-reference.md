# API Reference

All endpoints follow [API Standards](../../api/api-standards.md).

## Route Groups
- Staff (permission-checked): `/api/v1/media`

## Endpoints

| Method | Route | Permission | Purpose |
|---|---|---|---|
| POST | `/assets` | `media.asset.manage` | Upload one image (`multipart/form-data`, fields `file` and `scope`: `travel`, `shop` or `news`; optional `credit`, `tags` comma-separated, `alt` in English). 201 with the asset (`processing`), or 200 with the existing one and `duplicate: true` |
| GET | `/assets` | `media.asset.view` | The library. Filters: `scope`, `search` (name, alt, caption), `tag`, `status`, `needsAlt=true`, `archived=true`. Numbered pages with `page`, `pageSize` (1–100, default 25) and `sort` (`newest`, `oldest`, `name`); or newest first by `cursor` and `limit` (the image picker). Always returns `total`, the number matching the filters |
| GET | `/assets/{id}` | `media.asset.view` | One asset with its texts, variants and public URLs |
| PUT | `/assets/{id}` | `media.asset.manage` | Set `texts` (`{ locale, alt, caption }`), `credit` and `tags`, with `version` |
| POST | `/assets/{id}/archive` | `media.asset.manage` | Hide from the library; still served |
| POST | `/assets/{id}/restore` | `media.asset.manage` | Back in the library |
| POST | `/assets/{id}/reprocess` | `media.asset.manage` | Make the variants again (a failed asset, or new settings) |
| GET | `/tags` | `media.asset.view` | Tags in use, with counts; `scope` limits them to one business |

### Asset

```json
{
  "id": "0193…", "status": "ready", "originalName": "lalibela-sunrise.jpg",
  "width": 4032, "height": 3024, "hasAlpha": false, "color": "#8a6b4f",
  "placeholder": "data:image/webp;base64,…", "credit": "Dave", "tags": ["lalibela", "timket"],
  "texts": [{ "locale": "en", "alt": "Pilgrims in white at Bete Giyorgis", "caption": null }],
  "needsAlt": false, "archived": false, "revision": 1, "version": "4821",
  "preview": "https://img…/v/0193…/1/640.webp",
  "variants": [{ "format": "avif", "width": 320, "height": 240, "url": "https://img…/v/0193…/1/320.avif" }],
  "createdAtUtc": "…", "updatedAtUtc": "…"
}
```

## Shared contract for other modules
`IMediaLookup.FindAsync(ids)` returns `MediaImage` for each id that exists, archived ones included:
id, width, height, colour, placeholder, `alt` and `caption` by locale, credit, `hasAlt`, and
`sources` (format, width, URL) for the current ready revision. An asset that isn't ready has no
sources, so a page shows its placeholder until it is.

## Validation
- Upload: 413 over 20 MB. 415 for any type but JPEG, PNG, WebP or AVIF, with a specific message for HEIC. 400 for over 60 megapixels, under 200 px on the short side, an animated image, or a file that doesn't decode.
- Texts: locale must be a launch locale; lengths as in the [domain model](domain-model.md#business-rules). Tags are lower-cased and checked.
- PUT with a stale `version`: 409.
