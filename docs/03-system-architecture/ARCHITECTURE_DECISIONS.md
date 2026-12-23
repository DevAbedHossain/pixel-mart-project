# PixelMart – Decision Register and Architecture Decisions

> **Purpose:** The single register of every open decision (D-xx) and every architecture decision record (ADR). Other documents link here and never decide these points themselves.
> **Scope:** Business and technical decisions. **Status:** Draft v0.2.

## 1. Open Decisions
| ID | Decision needed | Options | Blocks | Owner | Priority |
|----|-----------------|---------|--------|-------|----------|
| **D-09** | **Six collections — resolved (project owner):** `user` (Better Auth users, with embedded cart and seller application), `categories`, `products`, `orders`, `payments` (one SSLCommerz transaction per order: validation details and callback events), `reviews`. Better Auth's `session`, `account` and `verification` are login infrastructure | Project owner | 04-database, schemas, indexes | Project owner | **RESOLVED** |
| D-01 | Tech stack, **remaining part**: frontend framework, UI library (backend and auth decided, see §2) | From the brief | Client scaffold | Brief / owner | **BLOCKING** for client |
| D-02 | Full feature list; mandatory / optional / challenge split; search and filter scope | From the brief | Scope, AC-11, discovery APIs | Brief | High |
| D-03 | How a user becomes a seller | Self-serve · Admin approval | M3, onboarding API | Owner | High |
| D-04 | Payment, **remaining part**: cart vs single item (built: single item), repeat purchase (built default: blocked), refunds (built: none), live mode date (provider decided, see §2) | Owner | M6, BR-10 | Owner | Medium |
| D-05 | Download delivery: link lifetime, download limits, who besides buyer may download | Signed URL (5–15 min) · streamed through API | M7, AC-13 | Owner | Medium |
| D-06 | Product fields, file types, size limits, price rules (free allowed?), deleting sold products | — | M4, validation, E-03 | Owner | High |
| D-07 | Admin capabilities | Users, sellers, products, orders management | M8, admin APIs | Brief / owner | Medium |
| D-08 | Visual design direction | A Studio Light (recommended) · B Pixel Dark | Design system | Owner | Medium |
| D-10 | Product lifecycle states and moderation | e.g. published only · draft/published · admin review | M4, M5, BR-06 | Brief / owner | Medium |
| D-11 | AI recommendations: what is recommended, inputs, provider, who sees it, where shown | Content-based · purchase-history-based · LLM API | M9 | Brief / owner | Medium |
| D-12 | File storage service for previews and product files | Object storage with signed URLs · other | M4, M7, env config | Owner | High |
| D-13 | Hosting, CI/CD platform, submission requirements (live URLs, README content) | From the brief | 08-deployment | Brief | Medium |
| D-14 | Role model: can sellers buy; single vs combined roles; how admins are created | Single role with seller ⊃ buyer · role list | Roles, permissions | Owner | High |

## 2. Resolved Decisions
| ID | Decision | Date | Source |
|----|----------|------|--------|
| D-01 (backend) | Backend: Node.js + Express 5 + TypeScript (run with tsx), MongoDB via the official driver, dotenv, cors; layout follows the owner's reference repo; backend folder `api/`. Validation and test libraries to be chosen when needed | 2026-12-21 | Project owner (to re-verify against the brief) |
| D-01 (auth) | Authentication: Better Auth (email/password, httpOnly session cookie, MongoDB adapter, `role` server-owned, default `buyer`), mounted at `/api/auth/*`. Uses 4 collections (`user`, `session`, `account`, `verification`) of the six allowed. MongoDB driver pinned to v7 for compatibility | 2026-12-22 | Project owner, chosen over a 1-collection custom JWT after the collection cost was explained |
| D-04 (provider) | Payment provider: SSLCommerz (sandbox until go-live), currency USD (SSLCommerz converts and settles in BDT; verification checks the USD amount). Payment details embedded in `orders` (no separate `payments` collection). Success callback and IPN both verify with the SSLCommerz validation API | 2026-12-22 | Project owner |

## 3. Architecture Decision Records (`REC`, status: Proposed)
| ADR | Decision | Reason | Depends on |
|-----|----------|--------|------------|
| ADR-01 | Single-page frontend in `client/` talks to a JSON REST API in `api/` under `/api/v1` | Matches the confirmed client/server split (C-01) | D-01 |
| ADR-02 | The server is the only authority for identity, roles, ownership, prices and payment status | Client code can be modified by users | — |
| ADR-03 | Sessions use a server-issued token in an `httpOnly`, `Secure`, `SameSite` cookie; if an external auth provider is used, the server verifies its token and issues its own session | Keeps tokens out of JavaScript (XSS) | D-01 |
| ADR-04 | Orders become `paid` only via server-side verification with the payment provider (webhook or server call); checkout requires an idempotency key | Prevents fake confirmations and duplicates | D-04 |
| ADR-05 | Product files live in private storage and are served only through short-lived signed URLs issued after an ownership check | Paid files must not be public | D-05, D-12 |
| ADR-06 | Both apps are organised by feature module (M1–M9), not by file type | Keeps modules independent and testable | — |
| ADR-07 | Orders store a snapshot of product title and price | Later product edits must not change order history | D-09 |
| ADR-08 | Money is stored as integer minor units (e.g. cents) plus a currency code | Avoids floating-point errors | D-04 |
| ADR-09 | AI recommendations run on the server, with timeout and a non-AI fallback | Protects API keys; page never breaks | D-11 |

## 4. Review History
| Date | Review | Result |
|------|--------|--------|
| 2026-12-20 | Pre-development technical review (24 issues) | 22 documentation fixes applied; no business requirement changed; no decision added or closed. Status: NOT READY, blocked by missing brief and D-09 |

## 5. Recording a Decision
1. Move the row from §1 to §2 with the date and source (brief section or owner).
2. Update every document that references the ID (search for `D-xx`).
3. Change affected `OPEN` labels to `REQ` (from brief) or approved `REC`.
