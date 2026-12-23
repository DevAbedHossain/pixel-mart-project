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
    /** Platform's 10% of the sale price, fixed at checkout (brief: Seller Earnings). */
    commission?: Money;
    /** priceSnapshot − commission. */
    sellerEarning?: Money;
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
 * Order document. `payment` keeps the gateway reference the order needs; the
 * full transaction record (validation, events) lives in the `payments` collection.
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
    /** Commission rate at checkout (0.1 = 10%). */
    commissionRate?: number;
    status: OrderStatus;
    /** Client-generated UUID; unique per buyer (E-06). */
    idempotencyKey: string;
    payment: OrderPayment;
    paidAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export const orderCollection = db.collection<Order>("orders");

/* ---------- Payments collection (one of the six) ---------- */

/** initiated → paid | failed | cancelled. A late verified payment can still move failed/cancelled → paid (E-12). */
export type PaymentRecordStatus = "initiated" | "paid" | "failed" | "cancelled";

export type PaymentEventType = "session_opened" | "session_failed" | "success" | "ipn" | "fail" | "cancel" | "validation_failed" | "superseded" | "expired";

/** Audit trail of what the gateway told us and when (brief: "validation details for support and auditing"). */
export interface PaymentEvent {
    type: PaymentEventType;
    at: Date;
    note: string | null;
}

/** What the SSLCommerz validation API confirmed. Card numbers are never stored. */
export interface PaymentValidation {
    valId: string;
    /** VALID or VALIDATED. */
    gatewayStatus: string;
    bankTranId: string | null;
    cardType: string | null;
    cardBrand: string | null;
    cardIssuer: string | null;
    cardIssuerCountry: string | null;
    /** Amount we charged (USD). */
    chargedAmount: Money;
    /** What SSLCommerz settles in BDT, before and after its fee. */
    settledAmount: Money | null;
    storeAmount: Money | null;
    currencyRate: number | null;
    riskLevel: string | null;
    riskTitle: string | null;
    gatewayTranDate: string | null;
    validatedAt: Date;
}

/** One SSLCommerz transaction; each order has exactly one (a new Pay click makes a new order). */
export interface Payment {
    _id: ObjectId;
    orderId: ObjectId;
    buyerId: string;
    /** Snapshots for the admin payments table. */
    buyerName: string;
    buyerEmail: string;
    gateway: "SSLCommerz";
    tranId: string;
    amount: Money;
    status: PaymentRecordStatus;
    sessionKey: string | null;
    validation: PaymentValidation | null;
    /** Reason from the gateway (fail) or from us (cancelled, expired). */
    failureReason: string | null;
    events: PaymentEvent[];
    createdAt: Date;
    updatedAt: Date;
}

export const paymentCollection = db.collection<Payment>("payments");

export async function createPaymentIndexes(): Promise<void> {
    await paymentCollection.createIndexes([
        { key: { tranId: 1 }, name: "uniq_tran_id", unique: true },
        { key: { orderId: 1 }, name: "uniq_order", unique: true },
        { key: { status: 1, createdAt: -1 }, name: "status_created" },
        { key: { buyerId: 1, createdAt: -1 }, name: "buyer_created" },
    ]);
}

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
    /** The order's status after the callback was handled. */
    status: OrderStatus | null;
}
