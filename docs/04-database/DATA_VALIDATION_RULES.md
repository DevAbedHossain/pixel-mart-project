# PixelMart – Data Validation Rules

> **Purpose:** Exact validation for every input, applied on the server (authoritative) and mirrored on the client (feedback).
> **Scope:** All write endpoints. **Status:** `REC` unless marked; limits tied to decisions are noted.

## 1. General
- Validate at the API boundary with one schema per endpoint (`validate` middleware); reject unknown fields (S-12).
- Trim strings; normalise email to lowercase.
- Reject input keys starting with `$` or containing `.` if a document database is used (S-11, D-01).
- Validation failures return `400 VALIDATION_ERROR` with `details[]` per field (ERROR_HANDLING).

## 2. Field Rules
| Field | Rule | Error message |
|-------|------|---------------|
| `name` | 2–80 chars | "Name must be 2–80 characters." |
| `email` | Valid email, ≤ 254 chars, unique | "Enter a valid email." / "This email is already registered." |
| `password` (local auth only, D-01) | 8–72 chars, at least one letter and one number | "Password must be 8–72 characters with a letter and a number." |
| `title` | 3–120 chars | "Title must be 3–120 characters." |
| `description` | 20–5000 chars; stored as plain text or sanitised markdown | "Description must be 20–5000 characters." |
| `price` | Integer minor units; ≥ 0 or > 0 per D-06; maximum per D-06 | "Enter a valid price." |
| `currency` | Allowed list per D-04 | "Unsupported currency." |
| `previewImages` | jpg/png/webp; ≤ 5 MB each (`REC`); count per D-06; each URL must be one issued by EP-14 on PixelMart storage (S-17) | "Upload JPG, PNG or WEBP up to 5 MB." |
| product `file` | Type allowlist and size limit per **D-06**; checked by MIME sniffing and extension | "This file type or size is not allowed." |
| `fileUploadId` | Valid signature, not expired (1 h), uploader = current user (S-16) | "Upload expired or invalid. Upload the file again." |
| `idempotencyKey` | UUID v4 | "Invalid request key." |
| `page`, `limit` | Integers; `page ≥ 1`; `1 ≤ limit ≤ 48`, default 12 | — |
| route IDs | Valid ID format for the engine (D-01) | → 404 |

## 3. Server-Only Fields (never accepted from client)
`id`, `role`, `sellerId`, `buyerId`, order `status`, product `status` (unless D-10 lets sellers publish/unpublish), `price` on orders, `total`, `payment.*`, `paidAt`, `createdAt`, `updatedAt`, `file.storageKey`.
