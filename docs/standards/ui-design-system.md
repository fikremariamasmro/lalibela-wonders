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
  with the page's name, notifications and the account menu, phone sheet) and `PageHeader`.
- `apps/admin/src/components/kit.tsx`: small form compositions on the shared components
  (`Section`, `Grid`, `ChipGroup`, `Check`, `RowList`, `IconButton`, ...).
- Public-site compositions (hero, tour card, gallery) live in `apps/web/src/components` (Phase 1.3).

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
