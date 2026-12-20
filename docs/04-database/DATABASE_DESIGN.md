# PixelMart – Database Design

> **Purpose:** How PixelMart stores data and the constraints the design must meet.
> **Scope:** Persistence layer. **Status:** **BLOCKED by D-09.** The assignment mandates exactly six collections (C-03, `REQ`), but the source does not name them. No collection layout is proposed until D-09 is resolved.

## 1. Fixed Constraints
| ID | Constraint | Label |
|----|------------|-------|
| DB-C1 | Exactly six collections | `REQ` · names `BLOCKING D-09` |
| DB-C2 | Database engine | `OPEN D-01` |
| DB-C3 | No collection may be added to work around DB-C1 | `REC` (follows from DB-C1) |

## 2. Data the Confirmed Features Must Store
This is a list of **data needs**, not collections. After D-09 each need is mapped to one of the six collections (§4); needs that don't fit must be embedded in another collection or raised as a scope question.

| Data need | Required by | Label |
|-----------|-------------|-------|
| DN-01 User accounts (identity, role) | FR-01, FR-06 | `REQ` |
| DN-02 Seller onboarding data / status | FR-02 (status only if D-03 = approval) | `REQ` · D-03 |
| DN-03 Products (metadata, price, preview and file references, seller) | FR-03, FR-05 | `REQ` |
| DN-04 Orders (buyer, items, price snapshot, status) | FR-04 | `REQ` |
| DN-05 Payment records (provider IDs, status, idempotency key) | FR-04, ADR-04 | `REC` · may embed in DN-04 |
| DN-06 Download records (audit, limits) | D-05 | `OPEN` · optional |
| DN-07 Recommendation data / cache | FR-07 | `OPEN D-11` |
| DN-08 Categories / tags | FR-03 filters | `OPEN D-02` |

## 3. Design Principles (`REC`)
- Every record has `id`, `createdAt`, `updatedAt`.
- References by ID; denormalise only for snapshots (ADR-07) or read-heavy display fields (e.g. seller name on product).
- Money as integer minor units + currency (ADR-08).
- Soft-delete products that have orders (pending D-06) so order history stays valid.
- No secrets or file storage keys returned by default (exclude in queries).

## 4. Collection Mapping (to complete after D-09)
| # | Collection (from brief) | Data needs it holds | Owner module |
|---|-------------------------|---------------------|--------------|
| 1 | *BLOCKED D-09* | | |
| 2 | *BLOCKED D-09* | | |
| 3 | *BLOCKED D-09* | | |
| 4 | *BLOCKED D-09* | | |
| 5 | *BLOCKED D-09* | | |
| 6 | *BLOCKED D-09* | | |

Related: [COLLECTION_SCHEMAS.md](COLLECTION_SCHEMAS.md) · [DATA_RELATIONSHIPS.md](DATA_RELATIONSHIPS.md) · [INDEXING_STRATEGY.md](INDEXING_STRATEGY.md) · [DATA_VALIDATION_RULES.md](DATA_VALIDATION_RULES.md)
