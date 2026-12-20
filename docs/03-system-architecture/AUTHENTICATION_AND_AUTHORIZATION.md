# PixelMart – Authentication and Authorization

> **Purpose:** How users prove who they are, and how every request is checked for role and ownership.
> **Scope:** M1, M2 and every protected endpoint. **Status:** Draft v0.2. Mechanism is `REC` (ADR-03); provider is `OPEN D-01`.

## 1. Authentication (`REC`)
| Item | Specification |
|------|---------------|
| Credentials | If the server handles passwords: hash with bcrypt (cost ≥ 12) or argon2id; never logged or returned |
| External provider | If D-01 mandates one: client signs in with the provider; server verifies the provider token, then creates its own session |
| Session token | Signed token (e.g. JWT) with `sub` (user ID) only; lifetime 1 day (`REC`) |
| Transport | `httpOnly`, `Secure`, `SameSite=Lax` cookie; never `localStorage` |
| CSRF | `SameSite` cookie + check `Origin` against `CLIENT_ORIGIN` on state-changing requests. Exception: `POST /payments/webhook` (no cookie; signature-verified, see ORDER_AND_PAYMENT_FLOW §5) |
| Cross-site hosting | `SameSite=Lax` works only if client and API share a registrable domain (e.g. `pixelmart.example` + `api.pixelmart.example`). Hosting on two unrelated domains (including separate platform subdomains such as two different `*.<platform>.app` sites) requires `SameSite=None; Secure`, and the `Origin` check becomes the main CSRF defence. Choice depends on D-13 |
| Session revocation | Tokens are stateless; logout clears the cookie but a copied token stays valid until expiry (1 day). Role changes and bans still apply at once because the role is read from the database (§4) |
| Logout | Server clears the cookie |
| Brute force | Rate limit `/auth/login` and `/auth/register` (e.g. 10 per 15 min per IP) |

## 2. Request Pipeline
```mermaid
flowchart LR
  R[Request] --> A{authenticate}
  A -- no/invalid cookie on protected route --> E401[401 UNAUTHENTICATED]
  A -- ok --> L[load user from DB<br/>current role]
  L --> B{requireRole}
  B -- wrong role --> E403[403 FORBIDDEN]
  B -- ok --> V{validate body}
  V -- invalid --> E400[400 VALIDATION_ERROR]
  V -- ok --> O{ownership check<br/>in service}
  O -- not owner --> E404[404 NOT_FOUND]
  O -- ok --> H[handler]
```

## 3. Authorization Layers
| Layer | Where | Example |
|-------|-------|---------|
| Authentication | `authenticate` middleware | No cookie → 401 |
| Optional authentication | `optionalAuthenticate` middleware | Public routes that personalise when signed in (EP-17 `owned` flag, EP-24); no cookie → continue as visitor |
| Role | `requireRole('seller')` middleware | Buyer on `/seller/*` → 403 |
| Ownership | Service query filter | Query by `id` **and** `sellerId = currentUser.id` in one lookup; no match → 404 |
| Entitlement | Downloads service | Paid order containing product for this buyer, else 403 |

Ownership failures return **404**, not 403, so users can't probe which IDs exist (`REC`).

## 4. Role Source
The role is read from the database on every request (step "load user"), not from the token. A role change (FR-02) or a ban (D-07) takes effect immediately.

## 5. Frontend Route Guards (UX only)
| Guard | Rule | On failure |
|-------|------|------------|
| `guestOnly` | `/login`, `/register` | Signed in → `/account` |
| `requireAuth` | `/account/*`, checkout | → `/login?next=` |
| `requireRole(seller)` | `/seller/*` | Buyer → `/become-seller`; others → `/403` |
| `requireRole(admin)` | `/admin/*` | → `/403` |

The client learns the current user and role from `GET /auth/me`.
