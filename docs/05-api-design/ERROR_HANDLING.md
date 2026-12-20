# PixelMart – Error Handling

> **Purpose:** One error format and code list for the whole API, and how the client reacts to each.
> **Scope:** Server and client. **Status:** `REC`.

## 1. Error Codes
| HTTP | `code` | When | Client behaviour |
|------|--------|------|------------------|
| 400 | `VALIDATION_ERROR` | Body or query fails validation | Show `details[]` next to fields |
| 400 | `INVALID_SIGNATURE` | Webhook signature check fails | — (provider only) |
| 401 | `UNAUTHENTICATED` | No or invalid session; wrong login credentials | Redirect to `/login?next=`; on login form show "Email or password is incorrect." |
| 403 | `FORBIDDEN` | Wrong role | `/403` page or toast |
| 403 | `NOT_ENTITLED` | Download without paid order | Toast "Purchase this product to download it." |
| 404 | `NOT_FOUND` | Missing resource, or not owned (ownership hidden) | 404 page / empty state |
| 409 | `CONFLICT` | Duplicate email; already a seller | Inline message |
| 409 | `ALREADY_OWNED` | Repeat purchase (if D-04 forbids) | Show "In your library" |
| 409 | `IDEMPOTENCY_CONFLICT` | Same key, different body | Generate new key, ask user to retry |
| 413 | `PAYLOAD_TOO_LARGE` | Upload over limit (D-06) | Field error with limit |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | File type not allowed (D-06) | Field error with allowed types |
| 429 | `RATE_LIMITED` | Too many requests | "Too many attempts, try again in a few minutes." |
| 502 | `UPSTREAM_ERROR` | Payment, storage or AI service failed | Retry option; AI falls back silently |
| 503 | `SERVICE_UNAVAILABLE` | Health check: database unreachable (EP-25) | — (monitoring only) |
| 500 | `INTERNAL_ERROR` | Unexpected | Generic message + Retry |

## 2. Server Rules
1. Throw typed errors (`AppError(code, status, message, details?)`) from services; one `errorHandler` middleware formats the response.
2. Unknown errors → 500 `INTERNAL_ERROR` with a generic message; the stack trace goes to logs only.
3. Every error response includes `requestId`; the same ID is in the log entry.
4. Never reveal whether an email exists on login (same 401 message for unknown email and wrong password).
5. Log 4xx at `warn` only for security-relevant codes (401 bursts, 403, `INVALID_SIGNATURE`); 5xx at `error`.

## 3. Client Rules
- One API wrapper in `client/src/lib` parses the envelope and maps codes as in §1.
- Forms keep the user's input after an error.
- Network failure (no response): "Connection problem. Check your internet and retry."
