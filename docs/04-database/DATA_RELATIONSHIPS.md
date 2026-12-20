# PixelMart – Data Relationships

> **Purpose:** How the data needs relate, with cardinality and integrity rules.
> **Scope:** Conceptual model. **Status:** Conceptual only, `REC`. Physical form (reference vs embedded, which collection) is **BLOCKED by D-09**.

## 1. Conceptual Model
```mermaid
erDiagram
  USER ||--o{ PRODUCT : "sells (seller)"
  USER ||--o{ ORDER : "places (buyer)"
  ORDER ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : "is bought as"
  ORDER ||--o| PAYMENT : "is confirmed by"
  USER ||--o| SELLER_ONBOARDING : "applies (D-03)"
  USER ||--o{ DOWNLOAD : "downloads (D-05)"
  PRODUCT ||--o{ DOWNLOAD : "is downloaded"
```

## 2. Relationship Rules
| Relationship | Cardinality | Integrity rule | Label |
|--------------|-------------|----------------|-------|
| Seller → Product | 1 : many | `product.sellerId` must be a user with seller role at creation | `REQ` (FR-05) |
| Buyer → Order | 1 : many | `order.buyerId` from session | `REQ` (FR-04) |
| Order → Order item | 1 : 1 or many | Cart vs single item per D-04 | `OPEN D-04` |
| Product → Order item | 1 : many | Item keeps title/price snapshot (ADR-07) | `REC` |
| Order → Payment | 1 : 0..1 | Unique `providerPaymentId` | `REC` |
| User → Seller onboarding | 1 : 0..1 | Only if D-03 = approval | `OPEN D-03` |
| User / Product → Download | many : many | Only for paid orders | `OPEN D-05` |

## 3. Entitlement (derived, not stored separately unless D-09 requires)
A user owns product P if an order exists with `buyerId = user`, `status = paid`, and an item with `productId = P`. Used by downloads (M7), the "owned" badge and repeat-purchase rules (D-04). Entitlement does **not** depend on the product being visible: soft-deleted products stay in the buyer's library and downloadable.

## 4. Deletion Rules
| Deleted | Effect | Label |
|---------|--------|-------|
| Product with no orders at all | Hard delete allowed | `REC` |
| Product with paid or pending orders | Soft delete; hidden from discovery; buyers keep access | `REC` · `OPEN D-06` |
| User | Not specified | `OPEN D-07` |
