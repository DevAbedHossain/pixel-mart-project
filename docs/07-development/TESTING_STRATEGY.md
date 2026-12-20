# PixelMart – Testing Strategy

> **Purpose:** What is tested, at which level, and what must pass before release.
> **Scope:** Both apps. **Status:** `REC`. Test tools are chosen after D-01; testing requirements from the brief (D-02) override this.

## 1. Levels
| Level | Target | Focus | Where |
|-------|--------|-------|-------|
| Unit | Services, utilities (money, slug, validators) | Business rules BR-xx | `server/tests`, `client` feature folders |
| Integration (API) | Endpoints with a test database | Auth, roles, ownership, validation, status codes | `server/tests` |
| Component | Key UI components | States: loading, empty, error | `client` |
| End-to-end | Real browser against staging | UF-01 to UF-06 | Separate e2e folder |
| Manual | Responsive, accessibility | NFR-P03, NFR-P04 | Checklist below |

## 2. Must-Have Tests (release blockers)
| Test | Covers |
|------|--------|
| Non-seller calls every `/seller/*` endpoint → 403 | AC-05, S-02 |
| Seller A edits/deletes seller B's product → 404, unchanged | AC-08, S-03 |
| Non-admin calls `/admin/*` → 403 | AC-16 |
| Download link without paid order → 403 | AC-14, S-01 |
| Checkout ignores client price | AC-15b, S-04 |
| Same `Idempotency-Key` twice → one order | AC-15a, S-06 |
| Webhook with bad signature → 400, order unchanged | S-05 |
| Same webhook event twice → paid once | E-07 |
| Unknown fields (`role`, `sellerId`) are rejected | S-12 |
| Responses never include `passwordHash` or `storageKey` | S-13 |
| AI failure returns fallback with 200 | AC-18, E-09 |
| Seller B uses seller A's `fileUploadId` → rejected | S-16 |
| External URL in `previewImages` → 400 | S-17 |
| Valid signed webhook without cookie or Origin header → accepted | S-18 |
| `failed` order then verified payment event → `paid`; late `failed` event after `paid` → still `paid` | AC-15c, E-12 |
| Product with a pending order is soft-deleted, not hard-deleted | E-11 |
| Sales response contains no buyer email | S-19 |

## 3. Test Data
- Seed script: 1 admin, 2 sellers, 2 buyers, 10 products, 1 paid and 1 pending order.
- Payment tests use provider test mode and recorded webhook payloads.
- AI tests use a stub adapter; no real AI calls in CI.

## 4. Coverage and Gates
- Services ≥ 80% line coverage (`REC`); all must-have tests pass.
- CI runs unit + integration on every PR; e2e on `main` before deploy.

## 5. Manual Checklist (per release)
- [ ] 360px, 768px, 1280px: no horizontal scroll, all actions reachable
- [ ] Keyboard-only: register, buy, download
- [ ] Contrast audit has no AA errors
- [ ] Every page shows correct loading / empty / error / unauthorised states
