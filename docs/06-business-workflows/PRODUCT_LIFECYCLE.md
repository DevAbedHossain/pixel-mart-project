# PixelMart – Product Lifecycle

> **Purpose:** How a product is created, changed, shown and removed.
> **Scope:** M4, M5 (FR-03, FR-05). **Status:** `REC`. The set of states and any moderation step are **`OPEN D-10`**; deletion of sold products is **`OPEN D-06`**.

## 1. Create Product
```mermaid
sequenceDiagram
  participant C as Client (seller)
  participant API as API server
  participant FS as File storage
  participant DB as Database
  C->>API: POST /seller/uploads (preview image)
  API->>API: check type and size (D-06)
  API->>FS: store in public area
  API-->>C: preview URL
  C->>API: POST /seller/uploads (product file)
  API->>FS: store under private temp/ prefix (random key)
  API-->>C: fileUploadId (signed token: storageKey + uploaderId + expiry)
  C->>API: POST /seller/products {title, description, price, previewImages, fileUploadId}
  API->>API: verify fileUploadId signature, not expired, uploaderId = current user
  API->>FS: move file from temp/ to permanent private key
  API->>DB: insert product, sellerId = current user, status per D-10
  API-->>C: 201 product
```

## 2. States (`OPEN D-10`)
Minimum behaviour needed by confirmed requirements:
```mermaid
stateDiagram-v2
  [*] --> active: seller creates
  active --> active: seller edits
  active --> deleted: seller deletes
  deleted --> [*]
```
`active` = visible in discovery. Whether drafts, unpublishing or admin review exist is decided in D-10 and added here.

## 3. Rules
| Rule | Label |
|------|-------|
| Only the owning seller can edit or delete (404 otherwise) | `REQ` (FR-05) |
| Price changes don't affect existing orders (snapshot) | `REC` (ADR-07) |
| Replacing the product file: existing buyers get the new file | `REC` · confirm in D-06 |
| Deleting a product with **paid or pending** orders → soft delete; hidden from discovery; buyers keep access (a pending order may still become paid, E-11) | `REC` · `OPEN D-06` |
| Deleting a product with no orders at all → hard delete, and its stored files are removed | `REC` |
| A `fileUploadId` is usable only by the seller who uploaded it, within 1 h (S-16) | `REC` |
| Orphaned uploads stay under `temp/` and are removed by a storage lifecycle rule after 24 h (no database record, so C-03 is unaffected) | `REC` |
| Preview image URLs must be ones returned by EP-14 from PixelMart storage; external URLs are rejected (S-17) | `REC` |
