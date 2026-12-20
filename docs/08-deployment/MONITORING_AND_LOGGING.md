# PixelMart – Monitoring and Logging

> **Purpose:** What the system records and watches so problems are found quickly.
> **Scope:** API server and client errors. **Status:** `REC`. Tools depend on D-13.

## 1. Logging
| Item | Standard |
|------|----------|
| Format | One JSON line per event: `time, level, requestId, userId?, method, path, status, durationMs, message` |
| Levels | `error` 5xx and payment mismatches · `warn` 401 bursts, 403, invalid webhook signatures · `info` requests, order status changes · `debug` local only |
| Request ID | Generated per request, returned as `X-Request-Id`, included in error responses |
| Never log | Passwords, session tokens, cookies, payment secrets, full card data, signed URLs, `storageKey` |
| Business events | `order.created`, `order.paid`, `order.failed`, `download.link_issued`, `seller.onboarded`, `ai.fallback_used` |

## 2. Monitoring
| Signal | Alert when |
|--------|-----------|
| API health endpoint `GET /api/v1/health` (DB reachable) | Down for 2 checks |
| 5xx rate | > 2% of requests over 5 min |
| Payment/order mismatch | Reconciliation job finds a provider-confirmed payment whose order is not `paid` (abandoned checkouts stay `pending` normally and do not alert) |
| Webhook failures | Any `INVALID_SIGNATURE` burst or 5xx on webhook |
| AI fallback rate | > 50% over 1 h |
| Client errors | New unhandled error type in browser error reporting |

## 3. Retention
Logs kept 30 days (`REC`); no personal data beyond user ID.
