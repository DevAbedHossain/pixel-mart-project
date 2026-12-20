# PixelMart – Component Inventory

> **Purpose:** Reusable layouts and components to build once and share across pages.
> **Scope:** Frontend UI. **Status:** Draft v0.2, `REC`. Names are final; implementation depends on the UI library (D-01).

## 1. Layouts
| Layout | Used by | Contains |
|--------|---------|----------|
| `PublicLayout` | Home, products, auth, checkout | TopBar, main, Footer |
| `AccountLayout` | Account, library, orders | PublicLayout + account sub-nav |
| `DashboardLayout` | Seller and Admin pages | TopBar, Sidebar (tab bar on mobile), content |
| `AuthCardLayout` | Register, login | Centred card |

## 2. Components
| Component | Purpose | Key props / variants | Used in |
|-----------|---------|----------------------|---------|
| `TopBar` | Global navigation by role | role, user | All layouts |
| `Sidebar` | Dashboard nav | items, active | DashboardLayout |
| `Button` | Actions | primary, secondary, ghost, danger; loading; disabled | All |
| `TextField`, `TextArea`, `Select` | Form inputs | label, error, helper | Forms |
| `PriceInput` | Price entry in minor units | currency (D-04) | Product form |
| `FileUpload` | Preview and product file upload | accept, maxSize (D-06), progress | Product form |
| `ProductCard` | Product in grids | preview, title, seller, price, owned badge | Home, list, recommendations |
| `ProductGrid` | Responsive grid of cards | items, loading, empty | Home, list |
| `ProductGallery` | Preview images | images | Product detail |
| `SearchBar`, `FilterPanel` | Discovery controls | per D-02 | Product list |
| `Pagination` | Page navigation | page, totalPages | Lists, tables |
| `DataTable` | Dashboard tables; cards on mobile | columns, rows, loading, empty | Seller, admin, orders |
| `StatusBadge` | Order / product / onboarding status | status → colour + label | Tables, cards |
| `StatCard` | Dashboard summary | label, value | Dashboards |
| `ConfirmDialog` | Destructive confirmation | title, message, confirmLabel | Delete product |
| `Toast` | Success / error feedback | type, message | Global |
| `Skeleton` | Loading placeholders | shape | All data views |
| `EmptyState` | No data + next action | message, action | All data views |
| `ErrorState` | Failure + retry | message, onRetry | All data views |
| `RouteGuard` | Redirect by auth / role | requiredRole | Router |
| `DownloadButton` | Requests link, starts download | productId | Library |
| `RecommendationStrip` | AI recommendations with fallback | context (D-11) | Home, product detail |
