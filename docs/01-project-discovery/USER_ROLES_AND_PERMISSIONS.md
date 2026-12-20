# PixelMart – User Roles and Permissions

> **Purpose:** Define each role and exactly what it may do, as the basis for server-side authorization.
> **Scope:** Business permissions. Enforcement design: [AUTHENTICATION_AND_AUTHORIZATION.md](../03-system-architecture/AUTHENTICATION_AND_AUTHORIZATION.md). **Status:** Draft v0.2.

## 1. Roles
| Role | How obtained | Label |
|------|--------------|-------|
| Visitor | Not signed in | `REC` |
| Buyer | Registration (FR-01) | `REQ` |
| Seller | Becoming a seller (FR-02); method `OPEN D-03` | `REQ` |
| Admin | Creation method `OPEN D-14` | `REQ` |

**`OPEN D-14`:** does a seller keep buyer abilities (single role vs combined roles), and how are admin accounts created?

## 2. Permission Matrix (`REC`, derived from FR-01–FR-07)
✅ allowed · ❌ denied · ⚪ ownership required · ❓ open decision

| Action | Visitor | Buyer | Seller | Admin | Ref |
|--------|:------:|:-----:|:------:|:-----:|-----|
| Browse product list and detail | ✅ (D-02) | ✅ | ✅ | ✅ | FR-03, FR-P04 |
| Register | ✅ | ❌ | ❌ | ❌ | FR-01 |
| Become a seller | ❌ | ✅ | ❌ | ❌ | FR-02, D-03 |
| Create product | ❌ | ❌ | ✅ | ❓ D-07 | FR-05 |
| Edit / delete product | ❌ | ❌ | ⚪ own only | ❓ D-07 | FR-05, BR-04 |
| View own sales | ❌ | ❌ | ⚪ own only | ❓ D-07 | FR-P03 |
| Purchase product | ❌ | ✅ | ❓ D-14, BR-10 | ❓ D-14 | FR-04 |
| Download product file | ❌ | ⚪ paid order | ⚪ paid order / own product ❓ D-05 | ❓ D-07 | BR-11 |
| View own orders / library | ❌ | ⚪ | ⚪ | ⚪ | FR-P02 |
| See AI recommendations | ❓ D-11 | ✅ | ✅ | ✅ | FR-07 |
| Manage users / sellers / products / orders | ❌ | ❌ | ❌ | ❓ D-07 | FR-06 |

## 3. Enforcement Rules (`REC`)
1. The server decides every permission. The client only hides controls for usability.
2. "Own only" means the resource's `sellerId` / `buyerId` equals the authenticated user's ID, checked on every read and write.
3. A role change (e.g. becoming a seller) takes effect on the next request, without needing a fresh login (see AUTHENTICATION_AND_AUTHORIZATION §4).
