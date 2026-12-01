# Permissions

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `content.view` | See pages, settings and redirects in the admin, drafts included | No |
| `content.edit` | Create and edit pages, their texts, translations, FAQs, covers and links | No |
| `content.publish` | Publish, unpublish, archive and restore pages | No |
| `content.settings.manage` | Change a site's contact details, address, hours and social links | Yes (every page and search result shows them) |
| `content.redirects.manage` | Add, change and remove redirects | Yes (a wrong one sends visitors away from a page) |

## Role Mapping

| Role | Permissions |
|---|---|
| Admin | all |
| Editor | `content.view`, `content.edit`, `content.publish` |
| BookingsManager, ShopManager, Guide | `content.view` |

Editors write and publish pages; changing how the business is reached and where old addresses lead is Dave's.

## UI Rules
- Pages, Settings and Redirects appear in each module (Tours & Travel, Shop, News & Stories) with `content.view`, for that module's site only.
- Edit forms are read-only without `content.edit`; Settings without `content.settings.manage`; redirect actions without `content.redirects.manage`.
- Publish buttons show the problem checklist and appear only with `content.publish`.
