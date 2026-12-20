# PixelMart – Order and Payment Flow

> **Purpose:** Checkout, payment verification, idempotency and order status transitions.
> **Scope:** M6 (FR-04). **Status:** `REC` (ADR-04, ADR-07, ADR-08). Provider, cart vs single item, currency and repeat purchases are **`OPEN D-04`**. The flow is written provider-neutral (hosted checkout + webhook) so it fits most providers.

## 1. Checkout and Verification
```mermaid
sequenceDiagram
  participant C as Client (buyer)
  participant API as API server
  participant DB as Database
  participant P as Payment provider
  C->>API: POST /orders/checkout {items} + Idempotency-Key
  API->>DB: order with (buyerId, key) exists?
  alt exists
    API-->>C: original response (no new order)
  else new
    API->>DB: load products, check visible, check BR-10
    API->>DB: create order status=pending, snapshots, total from DB prices
    API->>P: create payment session (amount, currency, orderId in metadata)
    API-->>C: 201 order + redirectUrl
  end
  C->>P: buyer pays on provider page
  P-->>C: redirect to /checkout/result?orderId=…
  P->>API: POST /payments/webhook (signed event)
  API->>API: verify signature
  API->>P: (optional) fetch payment to confirm amount & status
  API->>DB: update order pending→paid if amount, currency, orderId match
  API-->>P: 200
  C->>API: GET /orders/:id (poll until not pending)
```
Never mark an order paid because of the browser redirect alone.

## 2. Order Status Transitions
```mermaid
stateDiagram-v2
  [*] --> pending: checkout created
  pending --> paid: verified payment event
  pending --> failed: provider reports terminal failure
  pending --> cancelled: session expired / cancelled
  failed --> paid: verified payment arrives late
  cancelled --> paid: verified payment arrives late
  paid --> [*]
```
| From | To | Trigger | Guard |
|------|----|---------|-------|
| — | `pending` | EP-18 | Products visible; BR-10 allows |
| `pending` | `paid` | Verified provider event | Amount + currency + orderId match; first time only |
| `pending` | `failed` | **Terminal** provider failure (not a single declined attempt; the buyer may retry within the same session) | — |
| `pending` | `cancelled` | Provider "session expired/cancelled" event, or reconciliation job finds the session expired | — |
| `failed` / `cancelled` | `paid` | Verified payment for this order arrives late or out of order | Same guards as `pending → paid`; log `warn` (money received must always grant access, E-12) |
| `paid` | anything | — | **Not allowed** (refunds: `OPEN D-04`) |

Transitions use a conditional update (`set status=paid where id=… and status in (pending, failed, cancelled)`), so concurrent events can't both succeed and a late `failed` event can never overwrite `paid`.

## 3. Idempotency
| Layer | Mechanism | Protects against |
|-------|-----------|------------------|
| Checkout | `Idempotency-Key` header; unique (`buyerId`, `idempotencyKey`) | Double click, client retry (E-06) |
| Client | New key per checkout attempt; same key reused on retry of that attempt | — |
| Webhook | Unique `providerPaymentId`; conditional status update; record processed event IDs if provider resends | Duplicate events (E-07) |
| Provider call | Pass the order ID as the provider's idempotency key where supported | Duplicate payment sessions |

## 4. Failure Handling
| Case | Behaviour |
|------|-----------|
| Webhook delayed | Result page shows "Confirming payment…" and polls EP-20 every 3 s for up to 60 s, then shows "We'll update your library once payment is confirmed." |
| Webhook missed | `REC`: a reconciliation job checks `pending` orders older than 15 min with the provider |
| Amount mismatch | Order stays `pending`; log `error`; manual review |
| Provider unavailable at checkout | 502 `UPSTREAM_ERROR`; order stays `pending` and later becomes `cancelled` |
| Two open checkouts for the same product (different keys, E-10) | If D-04 forbids repeat purchases, EP-18 also rejects when a `pending` order for the same buyer + product exists and returns that order instead; otherwise allowed |

## 5. Webhook Endpoint Requirements
- Exempt from session authentication, the `Origin`/CSRF check and the general rate limit; protected by signature verification instead.
- Signature is verified over the **raw** request body, so this route must not pass through the JSON body parser first.
- Respond `200` quickly once the event is recorded; unknown event types also get `200` (ignored) so the provider doesn't retry forever.
