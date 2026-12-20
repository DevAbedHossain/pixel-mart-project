# PixelMart – Collection Schemas

> **Purpose:** Field-level schema for each of the six collections.
> **Scope:** All persisted data. **Status:** **BLOCKED by D-09.** Schemas cannot be written until the six collections are named. This file holds the template and the field specifications that confirmed features need, ready to place into collections.

## 1. Schema Template (use for each collection after D-09)
```
## <Collection name>  (owner module: Mx)
Purpose:
| Field | Type | Required | Default | Constraints | Notes |
Indexes: → INDEXING_STRATEGY
Validation: → DATA_VALIDATION_RULES
Never returned by API:
```

## 2. Field Specifications by Data Need (`REC`, placement pending D-09)
**DN-01 User**
| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `id` | ID | yes | system |
| `name` | string | yes | 2–80 chars |
| `email` | string | yes | lowercase, unique (BR-01) |
| `passwordHash` | string | if local auth (D-01) | never returned |
| `role` | enum | yes | `buyer` · `seller` · `admin` (model per D-14) |
| `createdAt`, `updatedAt` | date | yes | system |

**DN-03 Product**
| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `id`, `slug` | ID, string | yes | slug unique, generated from title |
| `sellerId` | ref User | yes | set from session only (S-12) |
| `title` | string | yes | 3–120 chars |
| `description` | string | yes | 20–5000 chars |
| `price` | integer (minor units) | yes | ≥ 0 or > 0 per D-06 |
| `currency` | string | yes | ISO 4217, per D-04 |
| `previewImages` | list of URLs | yes | 1–N, public storage (D-06, D-12) |
| `file` | object `{ storageKey, fileName, size, mimeType }` | yes | private storage; `storageKey` never returned |
| `status` | enum | yes | values per D-10 |
| `deletedAt` | date | no | soft delete (D-06) |
| other fields (category, tags…) | — | — | `OPEN D-02, D-06` |

**DN-04 Order** (+ DN-05 payment fields if embedded)
| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `id` | ID | yes | system |
| `buyerId` | ref User | yes | from session |
| `items` | list `{ productId, sellerId, titleSnapshot, priceSnapshot }` | yes | 1 item or more per D-04 |
| `total`, `currency` | integer, string | yes | sum of `priceSnapshot` |
| `status` | enum | yes | `pending` · `paid` · `failed` · `cancelled` (see ORDER_AND_PAYMENT_FLOW) |
| `idempotencyKey` | string | yes | unique per buyer |
| `payment` | object `{ provider, providerPaymentId, verifiedAt }` | when paid | `providerPaymentId` unique |
| `paidAt` | date | when paid | — |

DN-02, DN-06, DN-07, DN-08: specified after D-03, D-05, D-11, D-02.
