# PixelMart – Project Structure

> **Purpose:** Folder layout for `client/` and `api/` so code lands in predictable places.
> **Scope:** Repository layout. **Status:** Draft v0.2, `REC` (ADR-06). File extensions, framework folders and config files are fixed after `OPEN D-01`.

## 1. Repository
```
pixelmart/
├── client/            frontend app
├── api/               backend API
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

## 3. Server (`api/`)
Layout follows the owner's reference backend (layered: config · infrastructure · modules · platform).
```
api/
├── scripts/                 one-off scripts: seed data, create indexes
└── src/
    ├── app.ts               Express app: middleware order, mounts routes/
    ├── server.ts            connects to MongoDB, then starts the HTTP server
    ├── application/         cross-module use cases (if any)
    ├── config/              env.ts (env loading + validation), db.ts (MongoDB connection)
    ├── infrastructure/      adapters to external services
    │   ├── mongodb/         collection access, indexes (six collections, D-09)
    │   ├── storage/         public + private file storage, signed URLs (D-12)
    │   ├── payment/         payment provider adapter + webhook verification (D-04)
    │   └── ai/              AI recommendation provider adapter (D-11)
    ├── modules/             one folder per business module
    │   ├── identity/        auth + users, auth.guard (requireRole)          (M1, M2)
    │   ├── seller/          onboarding                                       (M3)
    │   ├── product/         seller product CRUD, uploads                     (M4)
    │   ├── catalog/         public product list, detail, search              (M5)
    │   ├── order/           checkout, order queries                          (M6)
    │   ├── payment/         payment records, webhook                         (M6)
    │   ├── download/        library, signed download links                   (M7)
    │   ├── admin/                                                            (M8, D-07)
    │   └── recommendation/  recommendations + fallback                       (M9, D-11)
    ├── platform/            cross-cutting concerns
    │   ├── config/          shared constants
    │   └── logging/         logger, request ID
    ├── routes/              index.ts mounts every module router under /api/v1
    └── types/               shared and third-party type declarations
```
File naming inside a module: `<name>.route.ts` · `<name>.controller.ts` · `<name>.service.ts` · `<name>.model.ts` · `<name>.repository.ts` (database access).

Layer rule: route → controller (HTTP only) → service (business rules) → repository (database). Services never read `req`/`res`.
