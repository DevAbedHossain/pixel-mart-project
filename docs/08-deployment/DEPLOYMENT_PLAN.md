# PixelMart – Deployment Plan

> **Purpose:** Where each part runs and how a release goes live safely.
> **Scope:** Staging and production. **Status:** `REC`. Hosting platforms and submission requirements are **`OPEN D-13`**; storage **`OPEN D-12`**.

## 1. Topology
```mermaid
graph LR
  U[Users] -->|HTTPS| FE[Client hosting<br/>static / CDN · D-13]
  U -->|HTTPS| BE[API hosting · D-13]
  BE --> DB[(Managed database · D-01)]
  BE --> ST[(Object storage · D-12)]
  PAY[Payment provider] -->|webhook HTTPS| BE
  BE --> AI[AI service · D-11]
```

## 2. Requirements for Any Platform
| Need | Reason |
|------|--------|
| HTTPS on client and API domains | Secure cookies, payments |
| Client and API on the same registrable domain (e.g. `pixelmart.example` and `api.pixelmart.example`); otherwise `SameSite=None; Secure` cookies (AUTHENTICATION_AND_AUTHORIZATION §1) | Session cookie must reach the API (ADR-03) |
| Proxy-aware client IP (`TRUST_PROXY`) | Per-user rate limits (API_STANDARDS §6) |
| SPA fallback: unknown routes serve `index.html` | Client routing (refresh on `/seller/products` must work) |
| Secret settings for env vars | ENVIRONMENT_CONFIGURATION §4 |
| Public HTTPS URL for the webhook | ORDER_AND_PAYMENT_FLOW |
| Separate staging and production databases and storage | Safe testing |

## 3. Release Steps
1. Merge to `main` → CI passes (CI_CD_STRATEGY).
2. Deploy API to staging → run index script → run e2e tests.
3. Deploy client to staging → smoke test UF-01 to UF-06.
4. Promote the same build to production.
5. Production smoke test: home loads, register, `/auth/me`, product list, test checkout (if test mode), download.
6. Register or confirm the production webhook URL with the payment provider.

## 4. Rollback
- Keep the previous build; redeploy it if smoke tests fail.
- Database changes must be backward compatible for one release (add fields first, remove later).

## 5. Release Checklist
- [ ] All required env vars set in production
- [ ] CORS `CLIENT_ORIGIN` matches the production client URL
- [ ] Webhook secret matches provider dashboard
- [ ] Indexes created
- [ ] Seed/admin account created per D-14
- [ ] Live URLs recorded in README (D-13)
