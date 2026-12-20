# PixelMart – Indexing Strategy

> **Purpose:** Indexes needed for correctness (uniqueness) and for the main queries.
> **Scope:** Data needs in [DATABASE_DESIGN.md](DATABASE_DESIGN.md). **Status:** `REC`. Index **placement** (which collection) is **BLOCKED by D-09**; index syntax depends on D-01.

## 1. Required Indexes
| Data need | Fields | Type | Purpose | Query served |
|-----------|--------|------|---------|--------------|
| DN-01 User | `email` | unique | BR-01 | Login, register |
| DN-03 Product | `slug` | unique | Readable URLs | `GET /products/:slug` |
| DN-03 Product | `sellerId, createdAt desc` | compound | Seller's product list | `GET /seller/products` |
| DN-03 Product | `status, createdAt desc` | compound | Public listing | `GET /products` |
| DN-03 Product | `title, description` | text / search | Search (D-02) | `GET /products?q=` |
| DN-04 Order | `buyerId, idempotencyKey` | unique | Idempotent checkout (S-06) | `POST /orders/checkout` |
| DN-04 Order | `payment.providerPaymentId` | unique, sparse | One order per payment (S-06) | Webhook |
| DN-04 Order | `buyerId, status, createdAt desc` | compound | Order history, library, entitlement | `GET /orders`, `/me/library` |
| DN-04 Order | `items.sellerId, createdAt desc` | compound | Seller sales | `GET /seller/sales` |

Add filter fields (category, price range) only after D-02 confirms them.

## 2. Rules
- Every unique rule in BUSINESS_RULES is backed by a unique index, not only by application code.
- Indexes are created by a script in `server/src/db/` and run on deploy (DEPLOYMENT_PLAN).
- Check slow queries in staging before adding more indexes.
