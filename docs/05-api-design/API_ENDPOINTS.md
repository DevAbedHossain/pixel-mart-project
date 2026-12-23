# PixelMart – API Endpoints

> **Purpose:** Every endpoint with method, access and purpose. Bodies and responses: [REQUEST_RESPONSE_CONTRACTS.md](REQUEST_RESPONSE_CONTRACTS.md).
> **Scope:** `/api/v1`. **Status:** `REC`. Endpoints marked *D-xx* change when that decision closes. Admin endpoints are not listed until D-07.

Access: **P** public · **A** any signed-in user · **B** buyer · **S** seller · **O** owner of the resource · **Ad** admin · Error codes: [ERROR_HANDLING.md](ERROR_HANDLING.md)

## M1 Auth
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-01 | POST | `/auth/register` | P (guest) | Create account, set session | 400, 409, 429 |
| EP-02 | POST | `/auth/login` | P (guest) | Start session | 400, 401, 429 |
| EP-03 | POST | `/auth/logout` | A | End session | 401 |
| EP-04 | GET | `/auth/me` | A | Current user and role | 401 |

If an external auth provider is mandated (D-01), EP-01/EP-02 become `POST /auth/session` (exchange provider token).

## M2 Users
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-05 | GET | `/users/me` | A | Profile | 401 |
| EP-06 | PATCH | `/users/me` | A | Update `name` | 400, 401 |

## M3 Seller Onboarding (*D-03*)
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-07 | POST | `/seller/onboarding` | B | Become seller (self-serve) or submit application | 400, 401, 403, 409 |
| EP-08 | GET | `/seller/onboarding` | A | Application status (only if approval) | 401, 404 |

## M4 Product Catalogue (seller)
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-09 | GET | `/seller/products` | S | My products (paginated) | 401, 403 |
| EP-10 | POST | `/seller/products` | S | Create product | 400, 401, 403 |
| EP-11 | GET | `/seller/products/:id` | S + O | One of my products | 401, 403, 404 |
| EP-12 | PATCH | `/seller/products/:id` | S + O | Update product | 400, 401, 403, 404 |
| EP-13 | DELETE | `/seller/products/:id` | S + O | Delete (soft if sold, D-06) | 401, 403, 404 |
| EP-14 | POST | `/seller/uploads` | S | Upload preview (returns public URL) or product file (returns signed `fileUploadId`, 1 h) (*D-12*) | 400, 401, 403, 413, 415 |
| EP-15 | GET | `/seller/sales` | S | My sales (paginated): date, product, amount; no buyer personal data (S-19) | 401, 403 |

## M5 Discovery
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-16 | GET | `/products` | P (*D-02*) | Visible products; `q`, filters per D-02, `sort=newest\|price_asc\|price_desc` | 400 |
| EP-17 | GET | `/products/:slug` | P (*D-02*) | Product detail (no file data); `owned` flag when signed in | 404 |

## M6 Orders and Payment (*D-04*)
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-18 | POST | `/orders/checkout` | B | Create pending order + provider payment session; header `Idempotency-Key` | 400, 401, 403, 404, 409 |
| EP-19 | GET | `/purchases?page=&status=` | B | My orders (paginated), with payment and order status | 400, 401, 403 |
| EP-20 | GET | `/purchases/:orderId` | B + O | Order details and transaction information | 401, 403, 404 |
| EP-21 | POST | `/payments/webhook` | Provider (signature; no cookie, CSRF or rate-limit middleware) | Payment events → verify → update order | 400 |

## M7 Digital Delivery (*D-05*)
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-22 | GET | `/purchases/library?page=` | B | Products from paid orders, with download info | 400, 401, 403 |
| EP-23 | POST | `/purchases/library/:productId/download` | B + entitlement | 5-minute signed download URL (`GET /purchases/files/:token` redirects to the file) | 401, 403, 404, 410 |
| EP-26 | GET | `/purchases/summary` | B | Buyer overview: totals, recent purchases, recent downloads | 401, 403 |
| EP-27 | GET | `/purchases/owns/:productId` | B | Whether the buyer owns a product | 401, 403, 404 |

## M9 AI Recommendations (*D-11*)
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-24 | GET | `/recommendations` | A or P (*D-11*) | Recommended visible products; `context=home\|product:<id>`; fallback on AI failure | 400 |

## Operations
| ID | Method | Path | Access | Purpose | Errors |
|----|--------|------|--------|---------|--------|
| EP-25 | GET | `/health` | P | Liveness + database reachability for monitoring | 503 |

## M8 Admin (*D-07*)
To be defined after D-07. All admin routes: prefix `/admin`, access **Ad**, `403` for everyone else (AC-16).
