# PixelMart – Acceptance Criteria

> **Purpose:** Testable conditions that prove each requirement is met. Used by [TESTING_STRATEGY.md](../07-development/TESTING_STRATEGY.md).
> **Scope:** FR-01 to FR-07. **Status:** Draft v0.2. *Pending* criteria are completed when the linked decision closes.

## M1 Auth
| AC | Given / When / Then | Ref |
|----|---------------------|-----|
| AC-01 | **Given** a visitor, **when** they submit valid registration details, **then** an account is created and they are signed in or can sign in | FR-01 |
| AC-02 | **Given** an email already registered, **when** a visitor registers with it, **then** the request fails with `409 CONFLICT` and a clear message | FR-01, BR-01 |
| AC-03 | Required fields and login method | FR-01 · *Pending D-01* |

## M3 Seller Onboarding
| AC | Given / When / Then | Ref |
|----|---------------------|-----|
| AC-04 | **Given** a signed-in buyer, **when** they complete onboarding, **then** they gain (or apply for) seller access | FR-02 · *Pending D-03* |
| AC-05 | **Given** a non-seller, **when** they call any seller endpoint directly, **then** the API returns `403 FORBIDDEN` | FR-02, NFR-P01 |

## M4 Product Catalogue
| AC | Given / When / Then | Ref |
|----|---------------------|-----|
| AC-06 | **Given** a seller, **when** they create a product with valid fields, **then** it is saved with their `sellerId` | FR-05 · *Fields pending D-06* |
| AC-07 | **Given** a seller's product, **when** they edit or delete it, **then** only that product changes | FR-05 |
| AC-08 | **Given** seller A, **when** they edit or delete seller B's product via the API, **then** it returns `404 NOT_FOUND` and nothing changes | FR-05, BR-04 |

## M5 Discovery
| AC | Given / When / Then | Ref |
|----|---------------------|-----|
| AC-09 | **Given** visible products, **when** the product list opens, **then** a paginated list (default 12 per page, `REC`) is shown | FR-03 |
| AC-10 | **Given** a product, **when** its detail page opens, **then** title, preview, price and seller are shown and the product file URL is not exposed | FR-03, NFR-P02 |
| AC-11 | Search, filters, sorting | FR-03 · *Pending D-02* |

## M6 Orders and Payment · M7 Digital Delivery
| AC | Given / When / Then | Ref |
|----|---------------------|-----|
| AC-12 | **Given** a buyer, **when** payment is verified by the server, **then** the order status becomes `paid` exactly once | FR-04, BR-09 · *Provider pending D-04* |
| AC-13 | **Given** a paid order, **when** the buyer requests a download, **then** they receive a working link that expires | FR-04 · *Lifetime pending D-05* |
| AC-14 | **Given** a user without a paid order, **when** they request a download link, **then** the API returns `403 FORBIDDEN` | FR-04, BR-11 |
| AC-15 | **Given** a failed or cancelled payment, **then** no download access is granted | FR-04, E-04 |
| AC-15a | **Given** the same checkout request sent twice with one idempotency key, **then** exactly one order exists | E-06 |
| AC-15b | **Given** the client sends a modified price, **then** the order uses the server price | BR-08 |
| AC-15c | **Given** an order marked `failed` or `cancelled`, **when** a verified payment for it arrives, **then** it becomes `paid` and the buyer gets access; a later failure event never changes a `paid` order | E-12 |

## M8 Admin · M9 AI
| AC | Given / When / Then | Ref |
|----|---------------------|-----|
| AC-16 | **Given** a non-admin, **when** they call any admin endpoint, **then** the API returns `403 FORBIDDEN` | FR-06 |
| AC-17 | Admin capabilities | FR-06 · *Pending D-07* |
| AC-18 | **Given** a signed-in buyer, **when** recommendations load, **then** only visible products are shown; **if** the AI service fails, **then** a fallback list is shown | FR-07, E-09 · *Scope pending D-11* |

## Stage 1 Sign-off Checklist
- [ ] Brief added and every `REQ` traced to a brief section
- [ ] D-09 (six collections) resolved
- [ ] D-02 scope split confirmed
- [ ] All *Pending* criteria completed
- [ ] Project owner approval
