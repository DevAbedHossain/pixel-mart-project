# PixelMart – Security Architecture

> **Purpose:** Security boundaries, threats and the controls that address them.
> **Scope:** Whole system. **Status:** Draft v0.2. Controls are `REC` unless marked.

## 1. Trust Boundaries
```mermaid
graph LR
  subgraph Untrusted
    B[Browser / client app]
    W[Inbound webhooks]
  end
  subgraph Trusted [Server boundary]
    API[API server] --> DB[(Database)]
    API --> FS[(Private file storage)]
  end
  B -->|every input validated| API
  W -->|signature verified| API
  API --> P[Payment provider]
  API --> AI[AI service]
```
Everything from the browser, including role claims, prices and IDs, is untrusted.

## 2. Threats and Controls
| ID | Threat | Module | Control | Verified by |
|----|--------|--------|---------|-------------|
| S-01 | Paid file downloaded without purchase | M7 | Private storage; signed URL only after entitlement check (ADR-05) | AC-14 |
| S-02 | Role checks only in the UI | M2 | `requireRole` on every protected route (ADR-02) | AC-05, AC-16 |
| S-03 | Seller edits another seller's product | M4 | Ownership filter in every query | AC-08 |
| S-04 | Price tampering | M6 | Price read from database at checkout (BR-08) | AC-15b |
| S-05 | Fake payment confirmation | M6 | Verify with provider: webhook signature or server-side lookup (ADR-04) | AC-12 |
| S-06 | Duplicate orders / double processing | M6 | Idempotency key; unique provider payment ID | AC-15a |
| S-07 | Malicious or oversized uploads | M4 | Server-side MIME and extension allowlist, size limit (D-06); random storage keys; never execute uploads | Upload tests |
| S-08 | Weak credentials / brute force | M1 | Password hashing; rate limits on auth routes | Auth tests |
| S-09 | Token theft via XSS | M1 | `httpOnly` cookie; escape output; Content-Security-Policy | Header check |
| S-10 | CSRF | M1 | `SameSite` cookie + `Origin` check | Auth tests |
| S-11 | Query injection | All | Schema validation; parameterised queries; for a document database (D-01) also reject operator keys (`$`, `.`) in input | Validation tests |
| S-12 | Mass assignment (e.g. sending `role` or `sellerId`) | M2, M4 | Allowlist fields per endpoint; set `sellerId` from session | Validation tests |
| S-13 | Data leaks in responses | All | Never return password hashes, file storage keys or other users' emails | Contract tests |
| S-14 | Secrets exposed | All | Secrets only in server env; CI secret scan (NFR-P07) | CI |
| S-15 | Prompt injection / data leak via AI | M9 | Send only product data, no personal data; treat AI output as untrusted; only return product IDs from the candidate list. Seller-written text is untrusted input to the AI: wrap it as data, never as instructions, and cap its length | AC-18 |
| S-16 | Seller attaches another seller's uploaded file | M4 | `fileUploadId` is a signed token bound to the uploader and expiring in 1 h; checked at product create/update | Upload tests |
| S-17 | Tracking or malicious external image URLs in `previewImages` | M4 | Accept only URLs issued by EP-14 on PixelMart storage | Validation tests |
| S-18 | Webhook route blocked or abused | M6 | Exempt from cookie auth, CSRF check and general rate limit; signature verified over raw body (ORDER_AND_PAYMENT_FLOW §5) | Webhook tests |
| S-19 | Sellers see buyers' personal data | M4 | Sales responses (EP-15) contain order date, product and amount only; no buyer email | Contract tests |

## 3. Baseline Controls
- HTTPS everywhere; HSTS in production.
- Security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`).
- CORS allows only `CLIENT_ORIGIN`, with credentials.
- Request body size limit (e.g. 1 MB JSON; uploads per D-06).
- Generic error messages in production; details only in logs (ERROR_HANDLING).
- Dependencies scanned in CI (CI_CD_STRATEGY).
