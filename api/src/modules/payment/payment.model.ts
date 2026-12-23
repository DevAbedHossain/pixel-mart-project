import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";
import type { Money } from "../catalog/catalog.model.ts";
import type { CartItemView, CartSummary } from "../cart/cart.model.ts";

/* ---------- Database document ---------- */

/** Order lifecycle (ORDER_AND_PAYMENT_FLOW.md §2). `paid` is final; refunds are out of scope (D-04). */
export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";

/** Snapshot of the product at purchase time, so later edits never change history (ADR-07). */
export interface OrderItem {
    productId: ObjectId;
    sellerId: string;
    titleSnapshot: string;
    priceSnapshot: Money;
    /** Set by the purchase module when the buyer downloads (paid orders only). */
    downloadCount?: number;
    lastDownloadedAt?: Date | null;
}

/** SSLCommerz transaction details, embedded in the order (DN-05). */
export interface OrderPayment {
    provider: "sslcommerz";
    /** Our transaction id sent to SSLCommerz; unique per order. */
    tranId: string;
    /** Hosted payment page, kept so an idempotent retry can return it again. */
    gatewayUrl: string | null;
    /** SSLCommerz validation id, set once the payment is verified. */
    valId: string | null;
    verifiedAt: Date | null;
}

/**
 * Order document. Payment details are embedded instead of using a separate
 * `payments` collection: Better Auth already uses 4 of the 6 allowed
 * collections (C-03). The collection name stays provisional until D-09.
 */
export interface Order {
    _id: ObjectId;
    buyerId: string;
    items: OrderItem[];
    /** Sum of regular prices. */
    subtotal: Money;
    /** Sum of the discounts applied (subtotal − total). */
    discount: Money;
    /** What the buyer pays; the amount sent to SSLCommerz. */
    total: Money;
    status: OrderStatus;
    /** Client-generated UUID; unique per buyer (E-06). */
    idempotencyKey: string;
    payment: OrderPayment;
    paidAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export const orderCollection = db.collection<Order>("orders");

/** Unique indexes back the idempotency rules (INDEXING_STRATEGY.md, S-06). */
export async function createOrderIndexes(): Promise<void> {
    await orderCollection.createIndexes([
        { key: { buyerId: 1, idempotencyKey: 1 }, name: "uniq_buyer_idempotency_key", unique: true },
        { key: { "payment.tranId": 1 }, name: "uniq_payment_tran_id", unique: true },
        { key: { buyerId: 1, status: 1, createdAt: -1 }, name: "buyer_status_created" },
        // Entitlement checks: "has this buyer paid for this product?"
        { key: { buyerId: 1, "items.productId": 1, status: 1 }, name: "buyer_item_status" },
    ]);
}

/* ---------- Service result (ERROR_HANDLING.md) ---------- */

export interface FieldIssue {
    field: string;
    code: string;
    message: string;
}

export interface ServiceError {
    status: number;
    code: string;
    message: string;
    details?: FieldIssue[];
}

export type ServiceResult<T> = { ok: true; data: T } | ({ ok: false } & ServiceError);

/* ---------- Requests ---------- */

/** Billing details for SSLCommerz. Passed to the gateway only, never stored. */
export interface BillingDetails {
    name: string;
    phone: string;
    address: string;
    city: string;
    postcode: string;
    country: string;
}

/* ---------- Responses (REQUEST_RESPONSE_CONTRACTS.md, EP-18 / EP-20) ---------- */

/** GET /payments/preview — what the checkout page shows before payment. */
export interface CheckoutPreview {
    /** "cart" = every cart item; "direct" = the products named in the query (Buy now). */
    source: "cart" | "direct";
    items: CartItemView[];
    summary: CartSummary;
    gateway: { provider: "sslcommerz"; available: boolean; sandbox: boolean };
}

export interface CheckoutResponse {
    order: { id: string; status: OrderStatus; total: Money };
    payment: { redirectUrl: string };
}

export interface OrderView {
    id: string;
    status: OrderStatus;
    items: { productId: string; slug: string | null; thumbnail: string | null; title: string; price: Money }[];
    subtotal: Money;
    discount: Money;
    total: Money;
    paidAt: Date | null;
    createdAt: Date;
}

/** Where the browser goes after an SSLCommerz callback. */
export interface CallbackOutcome {
    orderId: string | null;
}
