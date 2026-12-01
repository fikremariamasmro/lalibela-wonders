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
  Dates and times show in Africa/Addis_Ababa time (the admin's `i18n/request.ts`), except where a page says UTC.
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
  with the page's name, notifications and the account menu, phone sheet),
  `PageHeader`/`Crumbs`, `ModuleHeader` (a module's breadcrumb and tabs), `ModuleOverview` (a module whose
  screens aren't built yet), `Tabbed` (tabs kept in `?tab=`, as on My account) and the notification bell.
- `apps/admin/src/components/kit.tsx`: small form compositions on the shared components
  (`Section`, `Grid`, `ChipGroup`, `Check`, `RowList`, `IconButton`, ...).
- `packages/ui/src/site-chrome.tsx` and `styles/public.css`: the public sites' shared header (the
  three sites, a language switcher with each language's own name, the WhatsApp call to action, and
  a phone menu that is a `<details>` disclosure, so it works without JavaScript), the footer
  (columns: explore, contact, languages) and the placeholder home. `publicChrome()` in
  `@lalibela/site-config` builds one site's own links for a language; no site links to the others.
- Public-site compositions (hero, tour card, gallery) live in `apps/web/src/components` (Phase 1.3).

## Menu and modules
The admin's menu is BranaPay's portal menu: **Home**; then **Business**, one module per
business (each on its own public site); then **Settings**, a collapsible group at the foot. My account and
notifications are reached from the top bar. There is no workspace switcher.

| Module | Address | Public site | Tabs today | Planned (shown on its overview) |
|---|---|---|---|---|
| Tours & Travel | `/travel` | lalibelawonderstours.com | Overview, Enquiries, Bookings, Tours, Destinations, Festivals, Departures, Pages, Photos, Site settings (with Payment instructions) | Trip builder, payments list (Phase 1) |
| Shop | `/shop` | shop.lalibelawonderstours.com | Overview, Pages, Photos, Site settings | Products, Orders, Shipping, Customers (Phase 2) |
| News & Stories | `/news` | media.lalibelawonderstours.com | Overview, Pages, Photos, Site settings | Stories, Films, Galleries (Phase 3); Travel guides (Phase 1) |

A module page is BranaPay's Membership: breadcrumb (Admin › Tours & Travel), then underline tabs; each tab is
its own address (`/travel/tours`), so links, reloads and Back land on it. Each module's **Photos** tab is the
shared table over that business's images only (thumbnail, tags, status, upload date, size; numbered pages);
there is no common media page, because the businesses are separate. A record inside a tab (a tour) has
its own breadcrumb (Admin › Tours & Travel › Tours › name) and no tabs. A new screen becomes a new tab.

Tabs stay stuck to the top of the page while it scrolls, on every page that has them (module tabs, a record's
Structure/language tabs, My account, Site settings). Tabs inside a module tab's panel stick just below the module's
row, so both stay visible. A tab row and its panel share one container: a sticky row can't leave its parent.

Every form field in every app has a placeholder: an example value for names, emails, phones, references and codes
(`name@example.com`, `+49 170 1234567`, `CBETETAA`), a short prompt for free text, and the allowed range for numbers
(the shared `NumberField` shows `min–max` by default). On the public sites placeholders are translated like the rest of
the text. Date and time pickers are the exception: the browser shows the format.

Every choice from a list uses the shared `SearchSelect` (`packages/ui/src/components/search-select.tsx`, on Base UI's
combobox, the same base as BranaPay's select): a styled trigger, a list in its own layer with a search box from 8
options (accent-insensitive), group headings, a second line per option where it helps, a check on the chosen one,
and "Clear" where no choice is allowed. In the portal, `Select` (written like a native select) and `SelectField`
render it, as do the table's filters and rows-per-page. On the sites, `CountrySelect` lists countries by name in the
visitor's language with flags and the usual ones first. Native `<select>` isn't used.

The top bar carries the page's name and line, the notification bell (a popover with All and Unread, "Mark all
as read", settings, and "View all notifications") and the account menu. Pages don't repeat the name as a large
heading: they open with the breadcrumb, and a page outside a module (Audit log, Team) adds a short title.
Home shows the launch checklist, figures across the businesses, the modules and quick actions. Menu and tab
links are `next/link` (client navigation, no page reload); a plain `<a>` is only for another site or a file.
After a deploy, a page left open that fails to load its files reloads itself once (`error.tsx`).

Each public site stands alone: its header links only to its own sections, the language switcher and the
WhatsApp call to action, never to the other two sites.

## Page patterns
- **Lists** are a `DataTable`: search, column choice, a coloured edge for a row's state paired with a
  labelled badge, and a click that opens a `DetailPanel`. Filters the API applies live in the address
  and open in a `FormDrawer` (audit log), or sit as pills above the table (email and push log); the
  ones in use show as chips that can be removed one by one. Cursor-paged lists have Newest/Older.
- **Messages** (notifications) are rows: an icon for the kind, unread dot and weight, title, two lines
  of text, relative time; All and Unread tabs.
- **My account** is a profile card beside tabs (Security; Notifications), as BranaPay's account page.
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
