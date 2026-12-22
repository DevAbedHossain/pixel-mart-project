# PixelMart – DESIGN.md

Direction: **Studio Light** (decision D-08, 2026-12-22), with a dark theme.
Calm, premium, editorial. Product previews carry the colour; the interface stays quiet.
Built with shadcn/ui + Tailwind. Tokens live in `client/src/app/globals.css`; pages use token names, never raw values.

Not based on a study of real marketplace sites (no reference library was connected); derived from the brief and the draft in `docs/02-product-design/DESIGN_SYSTEM.md`.

## Colour

| Token | Light | Dark | Role |
|---|---|---|---|
| `background` | `#FAFAF7` | `#121110` | Page background (warm off-white / warm near-black) |
| `card` | `#FFFFFF` | `#1B1A18` | Cards, panels, menus |
| `muted` | `#F2F1EC` | `#24221F` | Quiet section bands, chips, input fill |
| `border` | `#E7E5E0` | `#2F2D29` | Dividers, card and input borders |
| `foreground` | `#1C1B19` | `#F2F0EA` | Body text and headings |
| `muted-foreground` | `#6B6861` | `#A29E95` | Secondary text, meta |
| `primary` | `#3D3BBF` | `#8B89F0` | Primary buttons, links, focus ring, active nav |
| `primary-foreground` | `#FFFFFF` | `#121110` | Text on primary |
| `accent-warm` | `#D97706` | `#F5A524` | Only: star ratings, "Trending" rank badges |
| `success` | `#1F7A4D` | `#4ADE80` | Approved, paid |
| `warning` | `#A15C00` | `#FBBF24` | Pending |
| `destructive` | `#B42318` | `#F87171` | Errors, delete |

Rules: one primary, one accent, nothing else decorative. No gradients on text, no purple-to-blue gradients, no glass effects. Colour is never the only signal (status always has a label). Body text ≥ 4.5:1 in both themes.

## Typography

| Use | Font | Size / line height (mobile → desktop) | Weight |
|---|---|---|---|
| Display (hero) | Fraunces | 40/44 → 64/68 | 600 |
| Section heading (h2) | Fraunces | 30/36 → 40/48 | 600 |
| Card title (h3) | Inter | 16/24 | 600 |
| Lead paragraph | Inter | 18/28 → 20/30 | 400 |
| Body | Inter | 16/26 | 400 |
| Small / meta | Inter | 14/20 | 400–500 |
| Eyebrow / badge | Inter | 12/16, uppercase tracking 0.08em | 600 |
| Price | Inter, tabular figures | 16/24 | 600 |

Every section heading uses the same `SectionHeading` component: eyebrow + Fraunces h2 + optional one-line description, left-aligned. Paragraphs max ~65 characters wide.

## Spacing and layout

- 4px base scale (Tailwind default). Common steps: 8, 12, 16, 24, 32, 48, 64, 96.
- Content width: `max-w-7xl` (1280px) with 16px (mobile) / 24px (tablet) / 32px (desktop) side padding.
- Section spacing: 64px mobile, 96px desktop. Alternate plain and `muted` bands for rhythm.
- Product grid: 1 col (<640) · 2 col (≥640) · 3 col (≥1024). Featured: 3×2.

## Shape and depth

- Radius: `sm` 6px (badges, inputs) · `md` 8px (buttons) · `lg` 12px (cards) · `full` (avatars, pills).
- Borders separate surfaces. Shadows: none by default; `shadow-sm` on card hover only.
- Images: product thumbnails 4:3, `object-cover`, same size in every grid. Avatars 1:1 round.

## Components

- **Button**: primary (filled indigo), secondary (outline), ghost (quiet). 40px default height, 44px on touch targets. Visible 2px focus ring in `primary`. Disabled 50% opacity.
- **Link**: foreground with underline on hover; inline body links in `primary`.
- **Input**: 44px, `muted` fill in hero search, border elsewhere.
- **Product card**: equal height; 4:3 thumbnail, category badge, name (2 lines max), seller, rating (amber star + number), price with struck-through regular price when discounted. Whole card is one link to details.
- **Navbar**: sticky, `background/80` with bottom border on scroll. Mobile: sheet menu.
- **Footer**: 4 columns on desktop, stacked on mobile; X logo (not the bird) for the X link.

## Imagery and icons

- Icons: lucide-react only, 16–20px, stroke 1.75. No emoji as icons.
- Imagery: real product thumbnails from the API. No stock illustrations or fake screenshots.

## Motion

- Motion (framer-motion). Sections fade/slide up 16px on entering the viewport, 0.4s ease-out, once.
- Cards lift 2px on hover. Respect `prefers-reduced-motion` (no movement).
