# PixelMart – Sitemap and Navigation

> **Purpose:** Every route in the frontend, who can open it and how users navigate between them.
> **Scope:** Frontend routes. Page contents: [PAGE_STRUCTURE.md](PAGE_STRUCTURE.md). **Status:** Draft v0.2. Routes are `REC`; pages tied to open decisions are marked.

## 1. Route Map
| Route | Page | Access | Ref |
|-------|------|--------|-----|
| `/` | Home | Public | FR-03, FR-07 |
| `/products` | Product list | Public (D-02) | FR-03 |
| `/products/:slug` | Product detail | Public (D-02) | FR-03 |
| `/register` | Register | Visitor only | FR-01 |
| `/login` | Login | Visitor only | FR-P01 |
| `/checkout/:productId` or `/cart` | Checkout | Buyer | FR-04 · D-04 |
| `/checkout/result` | Payment result | Buyer | FR-04 |
| `/account` | Account overview | Signed in | FR-01 |
| `/account/library` | Library (purchased products, downloads) | Signed in | FR-P02 |
| `/account/orders` | Order history | Signed in | FR-04 |
| `/become-seller` | Seller onboarding | Buyer | FR-02 · D-03 |
| `/seller` | Seller dashboard | Seller | FR-05 |
| `/seller/products` | My products | Seller | FR-05 |
| `/seller/products/new` | Create product | Seller | FR-05 |
| `/seller/products/:id/edit` | Edit product | Seller (owner) | FR-05 |
| `/seller/sales` | My sales | Seller | FR-P03 |
| `/admin` | Admin dashboard | Admin | FR-06 · D-07 |
| `/admin/*` | Admin sections | Admin | Defined after D-07 |
| `/403` · `*` (404) | Unauthorised · Not found | Public | NFR-P05 |

```mermaid
graph TD
  Home["/ (Home)"] --> List["/products"]
  List --> Detail["/products/:slug"]
  Detail --> Checkout["Checkout (D-04)"]
  Checkout --> Result["/checkout/result"]
  Result --> Library["/account/library"]
  Home --> Register["/register"] --> Account["/account"]
  Account --> Become["/become-seller"] --> Seller["/seller"]
  Seller --> SProducts["/seller/products"] --> New["/seller/products/new"]
  SProducts --> Edit["/seller/products/:id/edit"]
  Seller --> Sales["/seller/sales"]
  Account --> Orders["/account/orders"]
  Admin["/admin (D-07)"]
```

## 2. Navigation by Role
| Area | Visitor | Buyer | Seller | Admin |
|------|---------|-------|--------|-------|
| Top bar | Logo, Products, search (D-02), Login, Register | + account menu (Library, Orders, Become a seller) | + "Seller dashboard" in account menu | + "Admin" in account menu |
| Dashboard sidebar | — | — | Overview, Products, Sales | Sections per D-07 |
| Mobile | Hamburger drawer with the same items; dashboard sidebar becomes a top tab bar | | | |

Route guards: see [AUTHENTICATION_AND_AUTHORIZATION.md](../03-system-architecture/AUTHENTICATION_AND_AUTHORIZATION.md) §5.
