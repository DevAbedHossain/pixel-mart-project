# PixelMart – Request and Response Contracts

> **Purpose:** Exact bodies and responses for the main endpoints. Field rules: [DATA_VALIDATION_RULES.md](../04-database/DATA_VALIDATION_RULES.md).
> **Scope:** Endpoints in [API_ENDPOINTS.md](API_ENDPOINTS.md). **Status:** `REC`. Product fields beyond those shown wait on D-06; all `data` is wrapped in the envelope from API_STANDARDS.

## EP-01 `POST /auth/register`
```json
// request
{ "name": "Rina Das", "email": "rina@example.com", "password": "pixel2026" }
// 201
{ "success": true, "data": { "user": { "id": "u_1", "name": "Rina Das", "email": "rina@example.com", "role": "buyer" } } }
```
Sets session cookie. Errors: 400 field errors · 409 `CONFLICT` (email in use).

## EP-04 `GET /auth/me`
```json
{ "success": true, "data": { "user": { "id": "u_1", "name": "Rina Das", "email": "rina@example.com", "role": "seller" } } }
```

## EP-07 `POST /seller/onboarding` (*D-03*)
```json
// request: fields per D-03
{ }
// 200 self-serve
{ "success": true, "data": { "user": { "id": "u_1", "role": "seller" } } }
// 201 approval
{ "success": true, "data": { "onboarding": { "status": "pending", "submittedAt": "2026-12-20T10:00:00Z" } } }
```
409 if already a seller or an application is pending.

## EP-10 `POST /seller/products`
```json
// request
{
  "title": "Minimal Icon Pack",
  "description": "120 line icons in SVG and PNG, 24px grid.",
  "price": { "amount": 1500, "currency": "USD" },
  "previewImages": ["https://cdn.example.com/previews/abc.webp"],
  "fileUploadId": "up_92k"
}
// 201
{ "success": true, "data": { "product": {
  "id": "p_1", "slug": "minimal-icon-pack", "sellerId": "u_1",
  "title": "Minimal Icon Pack", "price": { "amount": 1500, "currency": "USD" },
  "previewImages": ["https://cdn.example.com/previews/abc.webp"],
  "file": { "fileName": "icons.zip", "size": 4821331 },
  "status": "<per D-10>", "createdAt": "2026-12-20T10:00:00Z" } } }
```
`fileUploadId` is the signed token from EP-14; rejected if it belongs to another seller or has expired (S-16). `previewImages` must be URLs returned by EP-14 (S-17). `sellerId` is never accepted in the body. `file.storageKey` is never returned.

## EP-16 `GET /products?page=1&limit=12&sort=newest`
```json
{ "success": true,
  "data": { "items": [ { "id": "p_1", "slug": "minimal-icon-pack", "title": "Minimal Icon Pack",
    "price": { "amount": 1500, "currency": "USD" }, "previewImage": "https://cdn.example.com/previews/abc.webp",
    "seller": { "id": "u_1", "name": "Rina Das" } } ] },
  "meta": { "page": 1, "limit": 12, "total": 87, "totalPages": 8 } }
```

## EP-18 `POST /orders/checkout` (*D-04*)
```
Idempotency-Key: 3f1c2a9e-8b7d-4c1e-9a55-0d2f4e6b7a10
```
```json
// request (single item shown; cart form per D-04)
{ "items": [ { "productId": "p_1" } ] }
// 201
{ "success": true, "data": {
  "order": { "id": "o_1", "status": "pending", "total": { "amount": 1500, "currency": "USD" } },
  "payment": { "redirectUrl": "<provider checkout URL>" } } }
```
Errors: 404 product not found or not visible · 409 `ALREADY_OWNED` (if D-04 forbids repeat) · 409 `IDEMPOTENCY_CONFLICT` · 403 own product (if D-04/D-14 forbid).

## EP-20 `GET /orders/:id`
```json
{ "success": true, "data": { "order": {
  "id": "o_1", "status": "paid", "paidAt": "2026-12-20T10:02:11Z",
  "items": [ { "productId": "p_1", "title": "Minimal Icon Pack", "price": { "amount": 1500, "currency": "USD" } } ],
  "total": { "amount": 1500, "currency": "USD" } } } }
```
Used by the payment result page to poll while `pending`.

## EP-23 `POST /downloads/:productId/link`
```json
// 200
{ "success": true, "data": { "url": "<signed URL>", "expiresAt": "2026-12-20T10:12:00Z", "fileName": "icons.zip" } }
```
403 `NOT_ENTITLED` if no paid order contains the product.

## EP-24 `GET /recommendations?context=home`
```json
{ "success": true, "data": { "source": "ai", "items": [ { "id": "p_7", "slug": "…", "title": "…", "price": { "amount": 900, "currency": "USD" }, "previewImage": "…" } ] } }
```
`source` is `"ai"` or `"fallback"` (edge case E-09).
