# PixelMart – Seller Onboarding Flow

> **Purpose:** How a buyer becomes a seller.
> **Scope:** M3 (FR-02). **Status:** `REQ` that the step exists; method is **`OPEN D-03`**. Both candidate flows are documented so either can be built once D-03 is decided. Neither is chosen here.

## Option A – Self-serve
```mermaid
sequenceDiagram
  participant C as Client
  participant API as API server
  participant DB as Database
  C->>API: POST /seller/onboarding {fields per D-03}
  API->>API: authenticate, requireRole(buyer), validate
  API->>DB: set user.role = seller
  API-->>C: 200 user (role seller)
  C->>C: unlock /seller, redirect to dashboard
```

## Option B – Admin approval
```mermaid
stateDiagram-v2
  [*] --> pending: buyer submits application
  pending --> approved: admin approves (D-07)
  pending --> rejected: admin rejects
  approved --> [*]: user.role = seller
  rejected --> pending: resubmit (allowed? D-03)
```

## Rules for Both Options
| Rule | Label |
|------|-------|
| Only signed-in buyers can start onboarding | `REC` |
| A user who is already a seller gets `409 CONFLICT` | `REC` |
| The role change is applied by the server; the client never sends `role` | `REC` (S-12) |
| The new role takes effect on the next request (role read from DB) | `REC` |
| Onboarding fields (store name, payout details…) | `OPEN D-03` |
