# PixelMart – Digital Download Flow

> **Purpose:** How buyers get purchased files without exposing them to anyone else.
> **Scope:** M7 (FR-04, FR-P02). **Status:** `REC` (ADR-05). Link lifetime, download limits and extra allowed parties are **`OPEN D-05`**; storage service **`OPEN D-12`**.

## 1. Flow
```mermaid
sequenceDiagram
  participant C as Client (buyer)
  participant API as API server
  participant DB as Database
  participant FS as Private storage
  C->>API: POST /downloads/:productId/link
  API->>API: authenticate
  API->>DB: paid order with buyerId=user and item productId?
  alt not entitled
    API-->>C: 403 NOT_ENTITLED
  else entitled
    API->>FS: create signed URL (file.storageKey, expires 10 min)
    API->>DB: (optional, D-05) log download
    API-->>C: 200 {url, expiresAt, fileName}
    C->>FS: GET signed URL → file
  end
```

## 2. Rules
| Rule | Label |
|------|-------|
| Product files are stored in a private area; no public URL exists | `REC` (S-01) |
| `file.storageKey` is never sent to the client | `REC` (S-13) |
| Entitlement = paid order containing the product (DATA_RELATIONSHIPS §3) | `REC` |
| Signed URL lifetime 10 minutes | `REC` · `OPEN D-05` |
| Signed URL sets `Content-Disposition: attachment; filename="<fileName>"` | `REC` |
| Buyers keep access after the seller soft-deletes the product | `REC` · `OPEN D-06` |
| Download count limits | `OPEN D-05` (none by default) |
| Seller downloading own file / admin access | `OPEN D-05`, `D-07` |
| Alternative if storage can't sign URLs: API streams the file after the same check | `REC` fallback |
