# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `media.asset.view` | Browse the library and pick images | No |
| `media.asset.manage` | Upload, edit texts and tags, archive, restore, reprocess | No |

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | both |
| Editor | both |
| ShopManager | both (product photos) |
| BookingsManager | `media.asset.view` |
| Guide | none |

## UI Rules
- "Media" appears in the navigation with `media.asset.view`; upload, edit and archive controls only with `media.asset.manage`.
