# PixelMart – Project Structure

> **Purpose:** Folder layout for `client/` and `server/` so code lands in predictable places.
> **Scope:** Repository layout. **Status:** Draft v0.2, `REC` (ADR-06). File extensions, framework folders and config files are fixed after `OPEN D-01`.

## 1. Repository
```
pixelmart/
├── client/            frontend app
├── server/            backend API
├── docs/              this documentation
├── reference/         assignment brief
└── README.md          see 08-deployment/README_PLAN.md
```

## 2. Client (`client/src/`)
```
app/            router, providers, layouts (PublicLayout, AccountLayout, DashboardLayout)
features/
  auth/         pages, forms, api calls        (M1)
  account/      account, library, orders       (M2, M7)
  seller/       onboarding, products, sales    (M3, M4)
  catalog/      product list, detail, search   (M5)
  checkout/     checkout, payment result       (M6)
  admin/        admin pages                    (M8, D-07)
  recommendations/                             (M9)
components/     shared UI from COMPONENT_INVENTORY
lib/            api client, formatters (money, dates), guards
styles/         design tokens from DESIGN_SYSTEM
```
Rule: a feature may import from `components/` and `lib/`, not from another feature's internals.

## 3. Server (`server/src/`)
```
app/            app setup, middleware order, route mounting under /api/v1
config/         environment loading and validation (ENVIRONMENT_CONFIGURATION)
middleware/     authenticate, requireRole, validate, rateLimit, errorHandler, requestId
modules/
  auth/         routes · controller · service · validation        (M1)
  users/                                                          (M2)
  sellers/      onboarding                                        (M3)
  products/     seller CRUD + public catalogue                    (M4, M5)
  orders/       checkout, order queries                           (M6)
  payments/     provider adapter, webhook                         (M6)
  downloads/    library, signed links                             (M7)
  admin/                                                          (M8)
  recommendations/ AI adapter + fallback                          (M9)
db/             connection, collection models (six, D-09), indexes
lib/            errors, logger, money, storage adapter (D-12)
tests/          mirrors modules/
```
Layer rule: routes → controller (HTTP only) → service (business rules) → model (data). Services never read `req`/`res`.
