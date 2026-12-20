# PixelMart – User Flows

> **Purpose:** The screen-by-screen path for each key journey.
> **Scope:** What the user sees. System logic and state changes are in [06-business-workflows](../06-business-workflows/). **Status:** Draft v0.2.

## UF-01 Registration (FR-01)
```mermaid
flowchart LR
  A[Any page] --> B["/register"] --> C{Valid?}
  C -- no --> B
  C -- yes --> D[Signed in → back to previous page or /account]
```
Errors shown inline: invalid fields, email already used (AC-02).

## UF-02 Becoming a seller (FR-02, D-03)
```mermaid
flowchart LR
  A[Account menu: Become a seller] --> B["/become-seller form"]
  B --> C{D-03}
  C -- self-serve --> D[Seller dashboard unlocked]
  C -- approval --> E[Status: pending] --> F[Notified of approval or rejection]
```

## UF-03 Product discovery (FR-03, FR-07)
Home (recommended + latest) → Product list (search/filters D-02, pagination) → Product detail → Buy. Empty search shows "No products match" with a clear-filters action.

## UF-04 Purchasing (FR-04, D-04, D-05)
```mermaid
flowchart LR
  A[Product detail] --> B{Signed in?}
  B -- no --> L["/login?next=…"] --> A
  B -- yes --> C[Checkout summary] --> D[Payment provider]
  D --> E["/checkout/result"]
  E -- paid --> F[Library: Download]
  E -- pending --> G[Confirming… auto-refresh] --> E
  E -- failed --> C
```

## UF-05 Product management (FR-05)
Seller dashboard → My products → New product (details, price, preview, product file) → Save → appears in list with its status (D-10). Edit and delete from the list; delete needs confirmation and follows D-06 for sold products.

## UF-06 Downloading (FR-P02)
Account → Library → Download → browser starts download through a short-lived link. Expired link: user clicks Download again.
