# PixelMart – Design System

> **Purpose:** Design tokens and rules that every screen uses.
> **Scope:** Frontend visuals. **Status:** Draft v0.2. All values are `REC` (Direction A "Studio Light"), pending `OPEN D-08`. A UI library mandated by the brief (D-01) overrides these.

## 1. Direction (`OPEN D-08`)
| Option | Summary |
|--------|---------|
| **A – Studio Light** (recommended) | Warm off-white, single indigo accent, previews carry the page |
| B – Pixel Dark | Near-black, violet/cyan accents, grid texture |

## 2. Colour Tokens
| Token | Value | Use |
|-------|-------|-----|
| `color-bg` | `#FAFAF7` | Page background |
| `color-surface` | `#FFFFFF` | Cards, panels, modals |
| `color-border` | `#E7E5E0` | Dividers, card and input borders |
| `color-text` | `#1C1B19` | Body text |
| `color-text-muted` | `#6B6861` | Secondary text (AA on bg) |
| `color-primary` | `#3D3BBF` | Primary buttons, links, focus ring |
| `color-primary-hover` | `#2F2D9E` | Hover/active |
| `color-success` | `#1F7A4D` | Paid, published, success |
| `color-warning` | `#A15C00` | Pending states |
| `color-danger` | `#B42318` | Errors, destructive actions |
| `color-info` | `#1D5FA8` | Info notices |

Rule: colour is never the only signal; status always has a text label.

## 3. Typography
| Token | Font | Size / line-height | Use |
|-------|------|--------------------|-----|
| `text-display` | Fraunces 600 | 40/48 (mobile 32/40) | Home hero |
| `text-h1` | Fraunces 600 | 32/40 (mobile 28/36) | Page titles |
| `text-h2` | Inter 600 | 24/32 | Section titles |
| `text-h3` | Inter 600 | 18/28 | Card titles |
| `text-body` | Inter 400 | 16/24 | Default |
| `text-small` | Inter 400 | 14/20 | Meta, helper text |
| `text-caption` | Inter 500 | 12/16 | Badges, labels |
| `text-price` | Inter 600, tabular figures | 18/28 | Prices |

## 4. Spacing, Radius, Shadow
| Spacing | `space-1` 4 · `space-2` 8 · `space-3` 12 · `space-4` 16 · `space-6` 24 · `space-8` 32 · `space-12` 48 · `space-16` 64 (px) |
|---|---|
| **Radius** | `radius-sm` 6px (inputs, badges) · `radius-md` 8px (cards, buttons) · `radius-lg` 12px (modals) · `radius-full` (avatars, pills) |
| **Shadow** | `shadow-none` default (borders separate) · `shadow-sm` `0 1px 2px rgb(0 0 0 / .06)` hover cards · `shadow-md` `0 8px 24px rgb(0 0 0 / .10)` menus, modals |

## 5. Breakpoints and Grid
| Name | Min width | Columns | Gutter | Product grid |
|------|-----------|---------|--------|--------------|
| `mobile` | 0 | 4 | 16px | 1 (2 for small items) |
| `tablet` | 768px | 8 | 24px | 2–3 |
| `desktop` | 1024px | 12 | 24px | 3–4 |
| `wide` | 1280px | 12, max content 1200px | 32px | 4 |

## 6. Rules
- Preview images use fixed ratios (4:3 default, 1:1 for square items) with `object-fit: cover`.
- Minimum touch target 44×44px; visible focus ring `2px color-primary` with 2px offset.
- Motion 150–200 ms ease-out; respect `prefers-reduced-motion`.
- Dark mode: not planned (`REC`), unless the brief requires it.
