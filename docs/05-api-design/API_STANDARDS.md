# PixelMart – API Standards

> **Purpose:** Conventions every endpoint follows.
> **Scope:** `server/` HTTP API. **Status:** `REC` (ADR-01).

## 1. Basics
| Item | Standard |
|------|----------|
| Base URL | `/api/v1` |
| Format | JSON, UTF-8; `Content-Type: application/json` (uploads: `multipart/form-data` or signed upload URL, D-12) |
| Naming | Plural nouns, kebab-case paths, camelCase JSON fields |
| Auth | Session cookie (AUTHENTICATION_AND_AUTHORIZATION); `credentials: include` on the client |
| IDs | Opaque strings |
| Dates | ISO 8601 UTC, e.g. `2026-12-20T10:00:00Z` |
| Money | `{ "amount": 1500, "currency": "USD" }`, amount in minor units (ADR-08; currency per D-04) |

## 2. Methods and Status Codes
| Method | Use | Success |
|--------|-----|---------|
| GET | Read | 200 |
| POST | Create / action | 201 (create) · 200 (action) |
| PATCH | Partial update | 200 |
| DELETE | Delete | 204 |

Errors: see [ERROR_HANDLING.md](ERROR_HANDLING.md).

## 3. Response Envelope
```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 12, "total": 87, "totalPages": 8 } }
```
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Some fields are invalid.", "details": [ { "field": "title", "message": "Title must be 3–120 characters." } ], "requestId": "req_7f3a" } }
```
`meta` appears only on paginated lists.

## 4. Lists
- Query: `page` (default 1), `limit` (default 12, max 48), `sort` (allowed values per endpoint).
- Filters only as listed per endpoint in API_ENDPOINTS.

## 5. Idempotency
`POST /orders/checkout` requires header `Idempotency-Key: <uuid v4>`. Same key + same buyer → the original response is returned; same key with a different body → `409 IDEMPOTENCY_CONFLICT`.

## 6. Other
- Rate limits: auth routes 10 / 15 min / IP; other routes 300 / 15 min / IP (`REC`). Response `429 RATE_LIMITED`. `/payments/webhook` is exempt (S-18). Behind a proxy, the server must trust the proxy's client-IP header (`TRUST_PROXY`) or every user shares one limit.
- Every response carries `X-Request-Id` (MONITORING_AND_LOGGING).
- Breaking changes go to `/api/v2`; not expected for this project.
