# PixelMart – Module Breakdown

> **Purpose:** Business modules, their responsibilities and dependencies. Module IDs (M1–M9) are used in every document.
> **Scope:** Business view only; technical design is in [MODULE_ARCHITECTURE.md](../03-system-architecture/MODULE_ARCHITECTURE.md). **Status:** Draft v0.2. The module split is `REC`.

## 1. Modules
| ID | Module | Responsibility | Requirements |
|----|--------|----------------|--------------|
| M1 | Auth | Registration, login, logout, session | FR-01, FR-P01 |
| M2 | Users and Roles | Profiles, roles, access rules | FR-01, FR-06, NFR-P01 |
| M3 | Seller Onboarding | Turning a user into a seller | FR-02 |
| M4 | Product Catalogue | Seller product CRUD, preview and file upload | FR-05 |
| M5 | Discovery | Product list, detail, search, filters | FR-03, FR-P04 |
| M6 | Orders and Payment | Checkout, payment verification, order records | FR-04 |
| M7 | Digital Delivery | Library and secure downloads | FR-04, FR-P02, NFR-P02 |
| M8 | Admin | Platform oversight | FR-06 (D-07) |
| M9 | AI Recommendations | Recommended products for buyers | FR-07 (D-11) |

## 2. Dependencies
| Module | Depends on | Reason |
|--------|------------|--------|
| M2 | M1 | Roles attach to authenticated users |
| M3 | M1, M2 | Only a registered user can become a seller |
| M4 | M2, M3 | Only sellers manage products |
| M5 | M4 | Lists catalogue products |
| M6 | M1, M4 | Signed-in buyer; price comes from the product |
| M7 | M6 | Access only after a paid order |
| M8 | M2, M4, M6 | Acts on users, products and orders (scope D-07) |
| M9 | M4, M5 (inputs D-11) | Recommends catalogue products |

```mermaid
graph LR
  M1[M1 Auth] --> M2[M2 Users & Roles]
  M2 --> M3[M3 Seller Onboarding]
  M3 --> M4[M4 Product Catalogue]
  M4 --> M5[M5 Discovery]
  M4 --> M6[M6 Orders & Payment]
  M1 --> M6
  M6 --> M7[M7 Digital Delivery]
  M2 --> M8[M8 Admin]
  M4 --> M8
  M6 --> M8
  M5 --> M9[M9 AI Recommendations]
```

## 3. Build Order (`REC`)
Detailed phases and decision gates: [DEVELOPMENT_ROADMAP.md](../07-development/DEVELOPMENT_ROADMAP.md).
- [ ] M1, M2 → [ ] M3 → [ ] M4 → [ ] M5 → [ ] M6 → [ ] M7 → [ ] M8 → [ ] M9
