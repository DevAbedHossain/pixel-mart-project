# PixelMart – System Architecture

> **Purpose:** The high-level shape of the system: parts, responsibilities and how they talk.
> **Scope:** Runtime architecture. **Status:** Draft v0.2. Structure is `REC` (ADR-01 to ADR-09); concrete technologies are `OPEN D-01`, `D-12`, `D-13`.

## 1. Context
```mermaid
graph LR
  U[Visitor / Buyer / Seller / Admin] -->|HTTPS| C[Client app<br/>client/]
  C -->|JSON REST /api/v1| S[API server<br/>server/]
  S --> DB[(Database<br/>6 collections · D-09)]
  S --> FS[(File storage<br/>private + public · D-12)]
  S --> PAY[Payment provider · D-04]
  PAY -->|webhook| S
  S --> AI[AI service · D-11]
  U -. signed URL download .-> FS
```

## 2. Responsibilities
| Concern | Frontend (`client/`) | Backend (`server/`) |
|---------|----------------------|---------------------|
| Rendering, routing, page states | ✅ | — |
| Input validation | For user feedback only | **Authoritative** (DATA_VALIDATION_RULES) |
| Authentication | Calls auth endpoints; holds no tokens in JS (ADR-03) | Issues and checks sessions |
| Authorization and ownership | Hides controls; route guards for UX | **Enforces every rule** (ADR-02) |
| Prices and totals | Displays | Calculates from database (BR-08) |
| Payments | Redirects to provider / shows result | Creates payment, verifies, updates order (ADR-04) |
| File uploads | Sends files with progress | Validates type and size, stores (D-06, D-12) |
| Downloads | Requests link, starts download | Checks paid order, issues signed URL (ADR-05) |
| AI recommendations | Shows results or fallback | Calls AI service, filters, caches (ADR-09) |
| Secrets | **None** | Database, payment, storage, AI keys |

## 3. Request Path (example: create product)
```mermaid
sequenceDiagram
  participant C as Client
  participant API as API server
  participant DB as Database
  C->>API: POST /api/v1/seller/products (cookie)
  API->>API: authenticate → requireRole(seller) → validate body
  API->>DB: insert product with sellerId = current user
  DB-->>API: product
  API-->>C: 201 { success, data }
```

## 4. Quality Attributes (`REC`)
| Attribute | Approach |
|-----------|----------|
| Security | Server-side checks, private files, verified payments (SECURITY_ARCHITECTURE) |
| Reliability | Idempotent checkout and webhook handling; AI fallback |
| Performance | Pagination everywhere; indexes per INDEXING_STRATEGY; CDN for public previews (D-13) |
| Maintainability | Feature modules (ADR-06); shared error format (ERROR_HANDLING) |
