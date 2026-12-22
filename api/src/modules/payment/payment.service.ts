import { ObjectId, MongoServerError } from "mongodb";
import SSLCommerzPayment from "sslcommerz-lts";
import { env } from "../../config/env.ts";
import { productCollection } from "../catalog/catalog.model.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import {
    orderCollection,
    type CallbackOutcome,
    type CheckoutResponse,
    type Order,
    type OrderView,
    type ServiceResult,
} from "./payment.model.ts";

/* ---------- Rules ---------- */

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** SSLCommerz ids are alphanumeric. Strict, because the SDK puts val_id into a URL unescaped. */
const SSL_ID = /^[A-Za-z0-9_]{1,100}$/;

/** SSLCommerz settles in BDT only (D-04). */
const CURRENCY = "BDT";

const fail = (status: number, code: string, message: string): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
});

/* ---------- SSLCommerz ---------- */

function gateway(): SSLCommerzPayment | null {
    if (!env.sslcommerz_store_id || !env.sslcommerz_store_pass) return null;
    return new SSLCommerzPayment(env.sslcommerz_store_id, env.sslcommerz_store_pass, env.sslcommerz_is_live);
}

/** Opens an SSLCommerz session for the order and stores its payment page URL. */
async function openGatewaySession(order: Order, buyer: AuthUser): Promise<ServiceResult<string>> {
    const sslcz = gateway();
    if (sslcz === null) {
        return fail(503, "PAYMENT_NOT_CONFIGURED", "Payments are not available right now.");
    }

    const callback = `${env.server_url}/api/v1/payments`;
    const response = await sslcz
        .init({
            total_amount: (order.total.amount / 100).toFixed(2),
            currency: CURRENCY,
            tran_id: order.payment.tranId,
            success_url: `${callback}/success`,
            fail_url: `${callback}/fail`,
            cancel_url: `${callback}/cancel`,
            ipn_url: `${callback}/ipn`,
            shipping_method: "NO",
            product_name: order.items.map((item) => item.titleSnapshot).join(", ").slice(0, 255),
            product_category: "Digital product",
            product_profile: "non-physical-goods",
            // Identity comes from the session; address fields are gateway-required placeholders.
            cus_name: buyer.name || "PixelMart buyer",
            cus_email: buyer.email,
            cus_add1: "N/A",
            cus_city: "Dhaka",
            cus_postcode: "1000",
            cus_country: "Bangladesh",
            cus_phone: "01700000000",
        })
        .catch((err: unknown) => ({ failedreason: String(err) }) as { GatewayPageURL?: string; failedreason?: string });

    if (!response.GatewayPageURL) {
        console.error("SSLCommerz init failed", { orderId: String(order._id), reason: response.failedreason });
        return fail(502, "UPSTREAM_ERROR", "The payment gateway is not reachable right now. Please try again.");
    }

    await orderCollection.updateOne(
        { _id: order._id },
        { $set: { "payment.gatewayUrl": response.GatewayPageURL, updatedAt: new Date() } }
    );

    return { ok: true, data: response.GatewayPageURL };
}

function toCheckoutResponse(order: Order, redirectUrl: string): CheckoutResponse {
    return {
        order: { id: String(order._id), status: order.status, total: order.total },
        payment: { redirectUrl },
    };
}

/** Returns the existing order's checkout response (idempotent replay, E-06 / E-10). */
async function replay(order: Order, buyer: AuthUser): Promise<ServiceResult<CheckoutResponse>> {
    if (order.status === "paid") return fail(409, "ALREADY_OWNED", "You already own this product.");
    if (order.status !== "pending") {
        return fail(409, "IDEMPOTENCY_CONFLICT", "This checkout has ended. Start a new one.");
    }

    if (order.payment.gatewayUrl) return { ok: true, data: toCheckoutResponse(order, order.payment.gatewayUrl) };

    // A previous attempt could not reach the gateway; try again for the same order.
    const opened = await openGatewaySession(order, buyer);
    return opened.ok ? { ok: true, data: toCheckoutResponse(order, opened.data) } : opened;
}

/* ---------- Checkout (EP-18) ---------- */

/**
 * POST /api/v1/payments/checkout — creates a pending order with a server-side
 * price snapshot and opens an SSLCommerz session (ORDER_AND_PAYMENT_FLOW.md §1).
 */
async function checkout(
    body: unknown,
    idempotencyKey: string | undefined,
    buyer: AuthUser
): Promise<ServiceResult<CheckoutResponse>> {
    if (!idempotencyKey || !UUID_V4.test(idempotencyKey)) {
        return fail(400, "VALIDATION_ERROR", "Header Idempotency-Key must be a UUID v4.");
    }

    const productId = typeof body === "object" && body !== null ? (body as { productId?: unknown }).productId : undefined;
    if (typeof productId !== "string" || !ObjectId.isValid(productId) || productId.length !== 24) {
        return fail(400, "VALIDATION_ERROR", "productId must be a valid product id.");
    }
    const productObjectId = new ObjectId(productId);

    // Same key again → the original order, never a second one (E-06).
    const previous = await orderCollection.findOne({ buyerId: buyer.userId, idempotencyKey });
    if (previous !== null) {
        if (!previous.items[0]?.productId.equals(productObjectId)) {
            return fail(409, "IDEMPOTENCY_CONFLICT", "This request key was already used for a different product.");
        }
        return replay(previous, buyer);
    }

    // Price and visibility come from the database, never the client (BR-08, S-04).
    const product = await productCollection.findOne({ _id: productObjectId, status: "approved", deletedAt: null });
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");

    if (product.sellerId === buyer.userId) return fail(403, "FORBIDDEN", "You can't buy your own product.");

    // The discount price, when set, is what the buyer pays.
    const unitPrice = product.discountPrice ?? product.price;
    if (unitPrice.currency !== CURRENCY || unitPrice.amount <= 0) {
        return fail(409, "CONFLICT", "This product can't be bought online right now.");
    }

    // Repeat purchases are blocked; an open checkout for the same product is reused (BR-10, E-10; default pending D-04).
    const existing = await orderCollection.findOne(
        { buyerId: buyer.userId, "items.productId": productObjectId, status: { $in: ["paid", "pending"] } },
        { sort: { createdAt: -1 } }
    );
    if (existing !== null) return replay(existing, buyer);

    const now = new Date();
    const orderId = new ObjectId();
    const order: Order = {
        _id: orderId,
        buyerId: buyer.userId,
        items: [
            {
                productId: product._id,
                sellerId: product.sellerId,
                titleSnapshot: product.name,
                priceSnapshot: unitPrice,
            },
        ],
        total: { amount: unitPrice.amount, currency: unitPrice.currency },
        status: "pending",
        idempotencyKey,
        payment: { provider: "sslcommerz", tranId: `PM${orderId.toHexString()}`, gatewayUrl: null, valId: null, verifiedAt: null },
        paidAt: null,
        createdAt: now,
        updatedAt: now,
    };

    try {
        await orderCollection.insertOne(order);
    } catch (err) {
        // A concurrent request with the same key won the unique index; replay its order.
        if (err instanceof MongoServerError && err.code === 11000) {
            const winner = await orderCollection.findOne({ buyerId: buyer.userId, idempotencyKey });
            if (winner !== null) return replay(winner, buyer);
        }
        throw err;
    }

    const opened = await openGatewaySession(order, buyer);
    if (!opened.ok) return opened;

    return { ok: true, data: toCheckoutResponse(order, opened.data) };
}

/* ---------- Order status (EP-20) ---------- */

/** GET /api/v1/payments/orders/:orderId — the buyer's own order; others get 404 (ownership hidden). */
async function getOrder(orderId: string, buyer: AuthUser): Promise<ServiceResult<{ order: OrderView }>> {
    if (!ObjectId.isValid(orderId) || orderId.length !== 24) return fail(404, "NOT_FOUND", "Order not found.");

    const order = await orderCollection.findOne({ _id: new ObjectId(orderId), buyerId: buyer.userId });
    if (order === null) return fail(404, "NOT_FOUND", "Order not found.");

    return {
        ok: true,
        data: {
            order: {
                id: String(order._id),
                status: order.status,
                items: order.items.map((item) => ({
                    productId: String(item.productId),
                    title: item.titleSnapshot,
                    price: item.priceSnapshot,
                })),
                total: order.total,
                paidAt: order.paidAt,
                createdAt: order.createdAt,
            },
        },
    };
}

/* ---------- SSLCommerz callbacks ---------- */

function readIds(body: unknown): { tranId: string | null; valId: string | null } {
    const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    const clean = (value: unknown) => (typeof value === "string" && SSL_ID.test(value) ? value : null);
    return { tranId: clean(record.tran_id), valId: clean(record.val_id) };
}

/**
 * Verifies a payment with the SSLCommerz validation API and marks the order
 * paid exactly once (ADR-04, S-05). Used by both the browser success callback
 * and the server-to-server IPN. A late payment also upgrades a failed or
 * cancelled order (E-12); a paid order is never changed.
 */
async function confirmPayment(body: unknown): Promise<CallbackOutcome> {
    const { tranId, valId } = readIds(body);
    if (tranId === null || valId === null) {
        console.warn("Payment confirm NO_OP: missing or invalid tran_id/val_id");
        return { orderId: null };
    }

    const order = await orderCollection.findOne({ "payment.tranId": tranId });
    if (order === null) {
        console.warn("Payment confirm NO_OP: unknown tran_id", { tranId });
        return { orderId: null };
    }
    const orderId = String(order._id);
    if (order.status === "paid") return { orderId };

    const sslcz = gateway();
    if (sslcz === null) return { orderId };

    const validation = await sslcz.validate({ val_id: valId }).catch(() => null);
    const verified =
        validation !== null &&
        (validation.status === "VALID" || validation.status === "VALIDATED") &&
        validation.tran_id === tranId &&
        validation.currency === order.total.currency &&
        Math.round(Number(validation.amount) * 100) === order.total.amount;

    if (!verified) {
        console.error("Payment confirm NO_OP: validation failed", { orderId, status: validation?.status });
        return { orderId };
    }

    const now = new Date();
    const updated = await orderCollection.updateOne(
        { _id: order._id, status: { $in: ["pending", "failed", "cancelled"] } },
        {
            $set: {
                status: "paid",
                "payment.valId": valId,
                "payment.verifiedAt": now,
                paidAt: now,
                updatedAt: now,
            },
        }
    );

    if (updated.modifiedCount === 1 && order.status !== "pending") {
        console.warn("Late payment upgraded order to paid", { orderId, from: order.status });
    }

    return { orderId };
}

/** Fail / cancel callbacks: only a still-pending order changes (never a paid one). */
async function closePayment(body: unknown, status: "failed" | "cancelled"): Promise<CallbackOutcome> {
    const { tranId } = readIds(body);
    if (tranId === null) return { orderId: null };

    const order = await orderCollection.findOneAndUpdate(
        { "payment.tranId": tranId, status: "pending" },
        { $set: { status, updatedAt: new Date() } },
        { returnDocument: "after" }
    );
    if (order !== null) return { orderId: String(order._id) };

    const existing = await orderCollection.findOne({ "payment.tranId": tranId }, { projection: { _id: 1 } });
    return { orderId: existing ? String(existing._id) : null };
}

export default {
    checkout,
    getOrder,
    confirmPayment,
    closePayment,
};
