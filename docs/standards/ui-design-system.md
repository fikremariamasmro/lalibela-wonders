# UI Design System

Brand rules come from the [brand guideline](brand-guideline.md); this file says how they become code.

## Where it lives
The admin follows BranaPay's portal (layout, components, interaction), in Lalibela Wonders' colours,
type and logo. The components were brought over from `@branapay/ui` and re-themed; screens are
built from them, never from page-specific CSS.

- `packages/ui/src/brand/tokens.css`: the brand variables (`--lw-*`): colours, neutrals, semantic
  colours, radii, shadows, fonts, phone minimums.
- `packages/ui/src/styles/admin.css`: the admin theme. It maps the tokens onto the variables the
  components read (`--primary` earth brown, `--accent` gold, `--sidebar` deep brown, `--card`,
  `--border`, ...) and holds the few component styles kept in CSS: sidebar rows, data table, tabs,
  the signed-out frame, and server-rendered tables and filter bars (same look as `DataTable`).
- `packages/ui/src/styles/shadcn-base.css`: data-* variants and animations for the Base UI
  primitives (from shadcn, MIT).
- `packages/ui/src/admin/*`: `Button`, `Badge`/`StatusBadge`, `Card`/`SectionHeader`, `Input`,
  `Select`, `FormField`, `DataTable` (search, filters, column choice, sorting, paging, row menus),
  `StatCard`, `Tabs`/`TabPanel`, `FormDrawer`/`FormSection`/`FieldRow`/`AffixInput`/`Textarea`,
  `DetailPanel`, `ConfirmModal`/`Modal`, `EmptyState`, `Breadcrumb`, `DateField`.
- `packages/ui/src/components/*`: Base UI primitives: `Dialog`, `Sheet`, `DropdownMenu`, `Popover`,
  `Tooltip`, `Switch`, `Checkbox`, `Avatar`, `Skeleton`, `Toaster` (sonner).
- `packages/ui/src/brand/brand-mark.tsx` and `packages/ui/assets/logo-*.png`: the roundel logo
  (v1's, cut to a circle), copied into each app's `public/brand/`.
- `apps/admin/src/components/shell/*`: the app shell (sidebar with the menu by permission, top bar
  with the page's name, notifications and the account menu, phone sheet), the workspace switcher,
  `PageHeader` and `WorkspacePreview` (a workspace whose screens aren't built yet).
- `apps/admin/src/components/kit.tsx`: small form compositions on the shared components
  (`Section`, `Grid`, `ChipGroup`, `Check`, `RowList`, `IconButton`, ...).
- `packages/ui/src/site-chrome.tsx` and `styles/public.css`: the public sites' shared header (the
  three sites, a language switcher with each language's own name, the WhatsApp call to action, and
  a phone menu that is a `<details>` disclosure, so it works without JavaScript), the footer
  (columns: explore, contact, languages) and the placeholder home. `publicChrome()` in
  `@lalibela/site-config` builds their links for one app and language, so web, shop and media match.
- Public-site compositions (hero, tour card, gallery) live in `apps/web/src/components` (Phase 1.3).

## Workspaces
The admin is split like BranaPay's modules: one workspace per business, each on its own public site.
The switcher at the top of the menu opens a workspace's overview; the last one used stays selected
on shared pages.

| Workspace | Address | Public site | Menu |
|---|---|---|---|
| Tours & Travel | `/travel` | lalibelawonderstours.com | Overview; Catalog (tours, destinations, festivals, departures); Sales (enquiries, bookings: Phase 1.4) |
| News & Stories | `/news` | media.lalibelawonderstours.com | Overview; Content (stories, films: Phase 3; travel guides: Phase 1) |
| Shop | `/shop` | shop.lalibelawonderstours.com | Overview; Store (products, orders, customers: Phase 2) |

Shared by all: Library (media) under the workspace's menu, and Settings (team, audit log, email and
push log), a collapsible group at the foot. My account and notification settings are in the account
menu. Planned screens show greyed with "Soon" so the structure is visible from the start. Menu links
are `next/link` (client navigation, no page reload); a plain `<a>` is only for another site or a
file.

## Page patterns
- **Lists** are a `DataTable`: search, column choice, a coloured edge for a row's state paired with a
  labelled badge, and a click that opens a `DetailPanel`. Filters the API applies live in the address
  and open in a `FormDrawer` (audit log), or sit as pills above the table (email and push log); the
  ones in use show as chips that can be removed one by one. Cursor-paged lists have Newest/Older.
- **Messages** (notifications) are rows: an icon for the kind, unread dot and weight, title, two lines
  of text, relative time; All and Unread tabs.
- **Settings** are `Section` cards; on/off choices are `Switch`es in a table (one column per channel),
  saved with one button that is enabled only after a change.
- **Forms**: every control has a visible label (`FormField` ties it to the control, or names a group)
  and a placeholder with an example of the expected value; the hint or error under it is announced
  with the control.
- **Main actions** sit in `PageHeader`'s actions (Upload photos, Send me a test email); a drawer
  holds what they open.

Saves confirm with a toast (top right); failures show on the form beside the fields. Signed-out
pages use the brand panel beside the form (above it on phones). Dates show as "1 Dec 2026".

## Tokens

| Token | Value | Use |
|---|---|---|
| `--lw-primary` | `#6B4F3A` earth brown | Brand, headings accents, primary surfaces |
| `--lw-secondary` | `#E6C9A8` warm sand | Section backgrounds, cards |
| `--lw-accent` | `#E0A106` golden sun | CTA buttons (text on gold is dark `#1A1A1A`) |
| `--lw-highlight` | `#D62828` cultural red | Urgency, festival badges; never body text |
| `--lw-ink` | `#1A1A1A` | Body text |
| `--lw-white` | `#FFFFFF` | Surfaces |

v1 used `#C9A646` as accent and `#E8D9C5` as secondary in places; the brand guideline's final
palette above replaces them. Contrast is checked for every text/background pair (AA).

## Typography
Playfair Display (headings), Open Sans (body), Noto Sans Ethiopic layered into both stacks.
Self-hosted via `@fontsource-variable`, only the needed subsets, `font-display: swap`.

## Theme
Light only on the public site (warm photography-led design). The admin follows the OS dark mode
from the same tokens.

## Rules
No raw hex values or arbitrary colours in components; reuse components rather than restyling
copies; every interactive component has visible focus and a 44 px target.
