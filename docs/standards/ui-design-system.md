# UI Design System

Brand rules come from the [brand guideline](brand-guideline.md); this file says how they become code.

## Where it lives
- `packages/ui/src/brand/tokens.css` — CSS variables (`--lw-*`): colour scales, neutrals, semantic
  colours (success, warning, danger, info, test), radii, shadows, fonts, spacing, the phone
  minimums (16 px base text, 44 px touch targets). Imported by both apps' `globals.css` and mapped
  into Tailwind 4 with `@theme`.
- `packages/ui/src/brand/tokens.ts` — the same values plus name and contact defaults, for the PWA
  manifest, email layout and OG image generation.
- `packages/ui/src/components/*` — `Button`, `Input`, `Select`, `Textarea`, `Label`, `Card`, `Badge`,
  `Dialog`, `Sheet`, `Tabs`, `Accordion` (FAQ), `Toast` (sonner), `Skeleton`, `EmptyState`,
  `ErrorState`, `Price` (currency-aware), `DateDisplay` (Gregorian + Ethiopian), `WhatsAppButton`.
- `packages/ui/src/admin/*` — `DataTable`, `StatCard`, `DetailPanel`, `ConfirmModal`, `SeoPreview`, `TranslationStatus`.
- Public-site compositions (hero, tour card, destination card, gallery, testimonial, CTA) live in
  `apps/web/src/components` because only the public site uses them.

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
