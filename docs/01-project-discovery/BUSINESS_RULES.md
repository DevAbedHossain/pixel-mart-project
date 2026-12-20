# PixelMart – Business Rules

> **Purpose:** The rules the system must enforce, independent of screens or code. Referenced by workflows, APIs and tests.
> **Scope:** All modules. **Status:** Draft v0.2.

## 1. Rules
| ID | Rule | Module | Label |
|----|------|--------|-------|
| BR-01 | An email address belongs to at most one account | M1 | `REC` |
| BR-02 | Only registered users can purchase or sell | M1 | `REQ` (FR-02, FR-04) |
| BR-03 | A user becomes a seller only through the onboarding step | M3 | `REQ` · method `OPEN D-03` |
| BR-04 | A seller can modify only their own products | M4 | `REQ` (FR-05 "own") |
| BR-05 | Product fields, file types and size limits | M4 | `OPEN D-06` |
| BR-06 | Which products are visible to buyers (lifecycle states) | M4, M5 | `OPEN D-10` |
| BR-07 | Discovery lists only products visible under BR-06 | M5 | `REC` |
| BR-08 | The order price is taken from the server, never from the client | M6 | `REC` |
| BR-09 | An order becomes `paid` only after server-side payment verification | M6 | `REC` |
| BR-10 | Repeat purchase of an owned product; seller buying own product | M6 | `OPEN D-04` |
| BR-11 | Only the buyer of a paid order (and parties allowed by D-05/D-07) may download a product file | M7 | `REQ` (FR-04) + `REC` |
| BR-12 | An order stores a snapshot of title and price at purchase time | M6 | `REC` |
| BR-13 | Admin capabilities | M8 | `OPEN D-07` |
| BR-14 | What AI recommendations are based on and who sees them | M9 | `OPEN D-11` |

## 2. Edge Cases
| ID | Case | Expected behaviour | Label |
|----|------|--------------------|-------|
| E-01 | Buyer tries to buy a product they already own | Per D-04 | `OPEN` |
| E-02 | Seller tries to buy their own product | Per D-04 / D-14 | `OPEN` |
| E-03 | Seller deletes a product that buyers have paid for | Per D-06; `REC`: existing buyers keep access | `OPEN` |
| E-04 | Payment fails or is cancelled | Order stays `failed`/`cancelled`; no access; buyer can retry | `REC` |
| E-05 | Signed-out user opens a Seller or Admin page | Redirect to login; API returns 401 | `REC` |
| E-06 | Same checkout submitted twice (double click, retry) | One order only (idempotency) | `REC` |
| E-07 | Payment confirmation arrives twice | Processed once; no duplicate access | `REC` |
| E-08 | Download link shared with someone else | Link expires quickly (`REC`, D-05) | `REC` |
| E-09 | AI service unavailable | Fallback list shown; page still works | `REC` |
| E-10 | Buyer opens two checkouts for the same product (two tabs, different keys) | Per D-04; `REC` if repeats are forbidden: second checkout returns the existing pending order | `OPEN D-04` |
| E-11 | Seller deletes a product while an order for it is still `pending` | Soft delete, so a late payment still grants access | `REC` |
| E-12 | Payment succeeds after the order was marked `failed` or `cancelled` | Order moves to `paid`; buyer gets access; logged | `REC` |
