# PixelMart – Module Architecture

> **Purpose:** Technical design of each module: what it owns, what it exposes, what it calls.
> **Scope:** M1–M9 (defined in [MODULE_BREAKDOWN.md](../01-project-discovery/MODULE_BREAKDOWN.md)). **Status:** Draft v0.2, `REC`.

| Module | Owns (data, D-09) | API (see API_ENDPOINTS) | Calls | Client feature |
|--------|-------------------|-------------------------|-------|----------------|
| M1 Auth | Credentials / sessions | `/auth/*` | M2 | `features/auth` |
| M2 Users and Roles | User profile, role | `/users/me` | — | `features/account` |
| M3 Seller Onboarding | Onboarding data / status (D-03) | `/seller/onboarding` | M2 (role change) | `features/seller` |
| M4 Product Catalogue | Products, preview and file references | `/seller/products/*`, `/seller/uploads` | Storage (D-12) | `features/seller` |
| M5 Discovery | — (reads M4) | `/products`, `/products/:slug` | M4 | `features/catalog` |
| M6 Orders and Payment | Orders, payment records | `/orders/*`, `/payments/webhook` | M4 (price), provider (D-04) | `features/checkout` |
| M7 Digital Delivery | Download records (optional, D-05) | `/me/library`, `/downloads/:productId/link` | M6 (paid check), storage | `features/account` |
| M8 Admin | — (acts on M2, M4, M6) | `/admin/*` (D-07) | M2, M4, M6 | `features/admin` |
| M9 AI Recommendations | Cache (optional, D-11) | `/recommendations` | M5, AI service | `features/recommendations` |

## Cross-module rules
1. A module changes another module's data only by calling that module's service (e.g. M3 calls `users.setRole()`), never its model directly.
2. Shared middleware (`authenticate`, `requireRole`, `validate`) lives in `server/src/middleware`; modules don't reimplement it.
3. External services (payment, storage, AI) are wrapped in adapters in `lib/` or the module, so a provider decision (D-04, D-11, D-12) changes one file.
4. Which data each module owns maps to the six collections only after **D-09**.
