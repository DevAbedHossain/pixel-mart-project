# PixelMart – Page Structure

> **Purpose:** The sections of each page and how each page behaves in every state.
> **Scope:** Pages in [SITEMAP.md](SITEMAP.md). **Status:** Draft v0.2. Section lists are `REC`; items depending on decisions are marked.

## 1. Pages
| Page | Main sections | Data (API) |
|------|---------------|------------|
| Home | Hero with search entry · Recommended for you (FR-07, D-11) · Latest products · Become-a-seller call to action | `GET /products`, `GET /recommendations` |
| Product list | Page title · search and filters (D-02) · product grid · pagination | `GET /products` |
| Product detail | Preview gallery · title, seller, price · description · Buy button (or "In your library" if owned, D-04) · related / recommended (D-11) | `GET /products/:slug` |
| Register / Login | Form card · link to the other form | `POST /auth/register`, `POST /auth/login` |
| Checkout | Order summary (server price) · pay button → provider (D-04) | `POST /orders/checkout` |
| Payment result | Success: link to Library · Pending: "confirming payment", polls order · Failed: retry | `GET /orders/:id` |
| Library | List of purchased products · Download button per item | `GET /me/library`, `POST /downloads/:productId/link` |
| Orders | Order table: date, items, total, status | `GET /orders` |
| Become a seller | Explanation · onboarding form (fields D-03) · status (if approval) | `POST /seller/onboarding` |
| Seller dashboard | Summary cards (products, sales; D-02) · recent sales | `GET /seller/sales` |
| My products | Table/grid with status (D-10) · New product · edit · delete (confirm dialog) | `GET /seller/products` |
| Create / Edit product | Form: details · price · preview upload · product file upload (D-06, D-12) · Save | `POST`/`PATCH /seller/products` |
| My sales | Sales table: product, date, amount | `GET /seller/sales` |
| Admin | Defined after D-07 | — |

## 2. Page States (apply to every data view)
| State | Behaviour |
|-------|-----------|
| Loading | Skeletons matching the final layout (cards, table rows); buttons show a spinner and are disabled while submitting |
| Empty | Short message + next action. Library: "No purchases yet → Browse products". My products: "No products yet → Create product" |
| Error | Inline message with **Retry**; form errors shown next to each field from `error.details` |
| Success | Toast for actions (saved, deleted, onboarded); payment success uses the full result page |
| Unauthenticated | Redirect to `/login?next=<route>`; return after login |
| Unauthorised | `/403` page with a link home (e.g. buyer opening `/seller`) |
| Not found | 404 page; also used when a seller opens another seller's product (AC-08) |

## 3. Responsive Behaviour
| Element | Mobile (<768) | Tablet (768–1023) | Desktop (≥1024) |
|---------|---------------|-------------------|-----------------|
| Top bar | Logo + hamburger + account icon | Logo + key links + account | Full bar with search |
| Filters | Bottom sheet "Filters" button | Collapsible panel | Left sidebar |
| Product grid | 1 column | 2–3 columns | 3–4 columns |
| Product detail | Stacked: gallery, info, sticky Buy bar at bottom | Stacked, wider gallery | Two columns: gallery left, info right |
| Dashboard | Top tab bar; tables become stacked cards | Collapsible sidebar | Fixed sidebar + tables |
| Forms | Single column, full-width buttons | Single column, max 640px | Max 640px, centred |
