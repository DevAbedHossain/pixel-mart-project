/// <reference path="../../types/sslcommerz-lts.d.ts" />
// The package ships no types; Vercel compiles from the entry file, so the declaration is linked here.
import { ObjectId, MongoServerError } from "mongodb";
import SSLCommerzPayment, { type SSLCommerzInitResponse } from "sslcommerz-lts";
import { env } from "../../config/env.ts";
import { productCollection } from "../catalog/catalog.model.ts";
import { buildCart, readCart, removeFromCart } from "../cart/cart.service.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import {
    orderCollection,
    paymentCollection,
    type BillingDetails,
    type CallbackOutcome,
    type CheckoutPreview,
    type CheckoutResponse,
    type FieldIssue,
    type Order,
    type OrderView,
    type Payment,
    type PaymentEventType,
    type ServiceResult,
} from "./payment.model.ts";

/* ---------- Rules ---------- */

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** SSLCommerz ids are alphanumeric. Strict, because the SDK puts val_id into a URL unescaped. */
const SSL_ID = /^[A-Za-z0-9_]{1,100}$/;

/** Prices are in US dollars; SSLCommerz converts and settles in BDT (D-04). */
const CURRENCY = "USD";

/** Same limit as the cart. */
const ITEMS_MAX = 20;

/** Platform commission on each successful sale (brief: "10% of each successful product sale"). */
export const COMMISSION_RATE = 0.1;

/** An unpaid checkout is closed after this long (the buyer left the payment page). */
const PENDING_TTL_MS = 60 * 60 * 1000;

const fail = (status: number, code: string, message: string, details?: FieldIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details ? { details } : {}),
});

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

const orderProductIds = (order: Order) => order.items.map((item) => String(item.productId));

/** Adds one entry to a payment's audit trail, plus any field changes. */
async function logPayment(
    filter: { tranId: string } | { orderId: ObjectId },
    type: PaymentEventType,
    note: string | null,
    set: Partial<Payment> = {}
): Promise<void> {
    const now = new Date();
    await paymentCollection.updateOne(filter, {
        $set: { ...set, updatedAt: now },
        $push: { events: { $each: [{ type, at: now, note }], $slice: -50 } },
    });
}

/** Gateway text we keep for support: plain, short, single line. */
const cleanNote = (value: unknown) =>
    typeof value === "string" && value.trim() ? value.replace(/[^\w\s.,:()'/-]/g, "").replace(/\s+/g, " ").trim().slice(0, 200) || null : null;

/* ---------- Input ---------- */

/** Unique product ids from an array (body) or a comma list (query). Null when invalid. */
function parseProductIds(raw: unknown): string[] | null {
    const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : null;
    if (list === null || list.length === 0 || list.length > ITEMS_MAX) return null;
    if (!list.every((id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id.trim()))) return null;
    return [...new Set(list.map((id: string) => id.trim().toLowerCase()))];
}

/** Trimmed string of the allowed length, or an issue. */
function text(
    record: Record<string, unknown>,
    field: keyof BillingDetails,
    label: string,
    min: number,
    max: number,
    issues: FieldIssue[]
): string {
    const value = typeof record[field] === "string" ? (record[field] as string).trim().replace(/\s+/g, " ") : "";
    if (value.length < min || value.length > max) {
        issues.push({
            field: `billing.${field}`,
            code: value.length === 0 && min > 0 ? "REQUIRED" : "INVALID_LENGTH",
            message: min > 0 && value.length === 0 ? `${label} is required.` : `${label} must be ${min}–${max} characters.`,
        });
    }
    return value;
}

/** Billing details SSLCommerz requires. Optional address fields get gateway placeholders. */
function parseBilling(raw: unknown, issues: FieldIssue[]): BillingDetails {
    const record = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};

    const name = text(record, "name", "Full name", 2, 80, issues);
    const phone = text(record, "phone", "Phone number", 1, 20, issues);
    const digits = phone.replace(/\D/g, "");
    if (phone && (!/^\+?[\d\s-]+$/.test(phone) || digits.length < 7 || digits.length > 15)) {
        issues.push({ field: "billing.phone", code: "INVALID_FORMAT", message: "Enter a valid phone number, e.g. +8801712345678." });
    }
    const country = text(record, "country", "Country", 2, 56, issues);
    const city = text(record, "city", "City", 2, 56, issues);
    const address = text(record, "address", "Address", 0, 120, issues);
    const postcode = text(record, "postcode", "Postcode", 0, 12, issues);

    return { name, phone, country, city, address: address || "N/A", postcode: postcode || "0000" };
}

/* ---------- SSLCommerz ---------- */

function gateway(): SSLCommerzPayment | null {
    if (!env.sslcommerz_store_id || !env.sslcommerz_store_pass) return null;
    return new SSLCommerzPayment(env.sslcommerz_store_id, env.sslcommerz_store_pass, env.sslcommerz_is_live);
}

/** Opens an SSLCommerz session for the order and stores its payment page URL. */
async function openGatewaySession(order: Order, buyer: AuthUser, billing: BillingDetails): Promise<ServiceResult<string>> {
    const sslcz = gateway();
    if (sslcz === null) {
        return fail(503, "PAYMENT_NOT_CONFIGURED", "Payments are not available right now.");
    }

    const callback = `${env.server_url}/api/v1/payments`;
    const response = await sslcz
        .init({
            total_amount: (order.total.amount / 100).toFixed(2),
            currency: order.total.currency,
            tran_id: order.payment.tranId,
            success_url: `${callback}/success`,
            fail_url: `${callback}/fail`,
            cancel_url: `${callback}/cancel`,
            ipn_url: `${callback}/ipn`,
            shipping_method: "NO",
            num_of_item: order.items.length,
            product_name: order.items.map((item) => item.titleSnapshot).join(", ").slice(0, 255),
            product_category: "Digital product",
            product_profile: "non-physical-goods",
            // The email comes from the session, never the form.
            cus_name: billing.name,
            cus_email: buyer.email,
            cus_phone: billing.phone,
            cus_add1: billing.address,
            cus_city: billing.city,
            cus_postcode: billing.postcode,
            cus_country: billing.country,
        })
        .catch((err: unknown): SSLCommerzInitResponse => ({ failedreason: String(err) }));

    if (!response.GatewayPageURL) {
        console.error("SSLCommerz init failed", { orderId: String(order._id), reason: response.failedreason });
        await logPayment({ orderId: order._id }, "session_failed", cleanNote(response.failedreason ?? response.message));
        return fail(502, "UPSTREAM_ERROR", "The payment gateway is not reachable right now. Please try again.");
    }

    await Promise.all([
        orderCollection.updateOne(
            { _id: order._id },
            { $set: { "payment.gatewayUrl": response.GatewayPageURL, updatedAt: new Date() } }
        ),
        logPayment({ orderId: order._id }, "session_opened", null, { sessionKey: cleanNote(response.sessionkey) }),
    ]);

    return { ok: true, data: response.GatewayPageURL };
}

function toCheckoutResponse(order: Order, redirectUrl: string): CheckoutResponse {
    return {
        order: { id: String(order._id), status: order.status, total: order.total },
        payment: { redirectUrl },
    };
}

/** Returns the existing order's checkout response (idempotent replay, E-06 / E-10). */
async function replay(order: Order, buyer: AuthUser, billing: BillingDetails): Promise<ServiceResult<CheckoutResponse>> {
    if (order.status === "paid") return fail(409, "ALREADY_OWNED", "You already own this product.");
    if (order.status !== "pending") {
        return fail(409, "IDEMPOTENCY_CONFLICT", "This checkout has ended. Start a new one.");
    }

    if (order.payment.gatewayUrl) return { ok: true, data: toCheckoutResponse(order, order.payment.gatewayUrl) };

    // A previous attempt could not reach the gateway; try again for the same order.
    const opened = await openGatewaySession(order, buyer, billing);
    return opened.ok ? { ok: true, data: toCheckoutResponse(order, opened.data) } : opened;
}

/* ---------- Preview (checkout page) ---------- */

/**
 * GET /api/v1/payments/preview?productIds=a,b — the order summary before payment.
 * Without productIds it previews the whole cart. Prices come from the database.
 */
async function preview(query: Record<string, unknown>, buyer: AuthUser): Promise<ServiceResult<CheckoutPreview>> {
    const direct = query.productIds !== undefined;
    let entries;

    if (direct) {
        const ids = parseProductIds(query.productIds);
        if (ids === null) return fail(400, "VALIDATION_ERROR", `productIds must be 1–${ITEMS_MAX} valid product ids.`);
        const now = new Date();
        entries = ids.map((id) => ({ productId: new ObjectId(id), addedAt: now }));
    } else {
        entries = await readCart(buyer);
    }

    const view = await buildCart(entries, buyer);
    return {
        ok: true,
        data: {
            source: direct ? "direct" : "cart",
            ...view,
            gateway: { provider: "sslcommerz", available: gateway() !== null, sandbox: !env.sslcommerz_is_live },
        },
    };
}

/* ---------- Checkout (EP-18) ---------- */

/**
 * POST /api/v1/payments/checkout  body: { productIds, billing }
 * Creates one pending order for the products, with server-side price
 * snapshots, and opens an SSLCommerz session (ORDER_AND_PAYMENT_FLOW.md §1).
 */
async function checkout(
    body: unknown,
    idempotencyKey: string | undefined,
    buyer: AuthUser
): Promise<ServiceResult<CheckoutResponse>> {
    if (!idempotencyKey || !UUID_V4.test(idempotencyKey)) {
        return fail(400, "VALIDATION_ERROR", "Header Idempotency-Key must be a UUID v4.");
    }

    const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    const issues: FieldIssue[] = [];
    const productIds = parseProductIds(record.productIds);
    if (productIds === null) {
        issues.push({ field: "productIds", code: "INVALID", message: `Choose 1–${ITEMS_MAX} products to buy.` });
    }
    const billing = parseBilling(record.billing, issues);
    if (productIds === null || issues.length > 0) {
        return fail(400, "VALIDATION_ERROR", "Please check your billing details.", issues);
    }

    // Same key again → the original order, never a second one (E-06).
    const previous = await orderCollection.findOne({ buyerId: buyer.userId, idempotencyKey });
    if (previous !== null) {
        if (!sameSet(orderProductIds(previous), productIds)) {
            return fail(409, "IDEMPOTENCY_CONFLICT", "This request key was already used for different products.");
        }
        return replay(previous, buyer, billing);
    }

    // Price, visibility and ownership come from the database, never the client (BR-08, S-04).
    const now = new Date();
    const view = await buildCart(
        productIds.map((id) => ({ productId: new ObjectId(id), addedAt: now })),
        buyer
    );
    const blocked = view.items.find((item) => !item.available);
    if (blocked) {
        const owned = blocked.unavailableReason === "You already own this product.";
        return fail(
            409,
            owned ? "ALREADY_OWNED" : "ITEM_UNAVAILABLE",
            blocked.price ? `${blocked.name}: ${blocked.unavailableReason}` : (blocked.unavailableReason ?? "A product is unavailable.")
        );
    }
    if (view.items.some((item) => item.finalPrice?.currency !== CURRENCY || item.finalPrice.amount <= 0)) {
        return fail(409, "CONFLICT", "One of these products can't be bought online right now.");
    }

    // A new Pay click always gets a fresh order and gateway session: SSLCommerz
    // sessions expire and end after a failed attempt, so an old payment page
    // can't be reused. Older open orders for these products are closed (BR-10, E-10);
    // if one of them is still paid late, confirmPayment upgrades it (E-12).
    const productObjectIds = productIds.map((id) => new ObjectId(id));
    const superseded = await orderCollection
        .find({ buyerId: buyer.userId, status: "pending", "items.productId": { $in: productObjectIds } }, { projection: { _id: 1 } })
        .toArray();
    if (superseded.length > 0) {
        const ids = superseded.map((order) => order._id);
        await orderCollection.updateMany({ _id: { $in: ids }, status: "pending" }, { $set: { status: "cancelled", updatedAt: now } });
        await paymentCollection.updateMany(
            { orderId: { $in: ids }, status: "initiated" },
            {
                $set: { status: "cancelled", failureReason: "Replaced by a newer checkout.", updatedAt: now },
                $push: { events: { type: "superseded", at: now, note: null } },
            }
        );
    }

    const products = await productCollection
        .find({ _id: { $in: productObjectIds } }, { projection: { sellerId: 1 } })
        .toArray();
    const sellerOf = new Map(products.map((product) => [String(product._id), product.sellerId]));

    const orderId = new ObjectId();
    const order: Order = {
        _id: orderId,
        buyerId: buyer.userId,
        items: view.items.map((item) => {
            const price = item.finalPrice!;
            const commission = Math.round(price.amount * COMMISSION_RATE);
            return {
                productId: new ObjectId(item.productId),
                sellerId: sellerOf.get(item.productId) ?? item.seller!.id,
                titleSnapshot: item.name,
                priceSnapshot: price,
                commission: { amount: commission, currency: price.currency },
                sellerEarning: { amount: price.amount - commission, currency: price.currency },
            };
        }),
        subtotal: view.summary.subtotal,
        discount: view.summary.discount,
        total: view.summary.total,
        commissionRate: COMMISSION_RATE,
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
            if (winner !== null) return replay(winner, buyer, billing);
        }
        throw err;
    }

    // The transaction record, filled in as SSLCommerz reports back.
    await paymentCollection.insertOne({
        _id: new ObjectId(),
        orderId: order._id,
        buyerId: buyer.userId,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        gateway: "SSLCommerz",
        tranId: order.payment.tranId,
        amount: order.total,
        status: "initiated",
        sessionKey: null,
        validation: null,
        failureReason: null,
        events: [],
        createdAt: now,
        updatedAt: now,
    });

    const opened = await openGatewaySession(order, buyer, billing);
    if (!opened.ok) return opened;

    return { ok: true, data: toCheckoutResponse(order, opened.data) };
}

/* ---------- Order status (EP-20) ---------- */

/** GET /api/v1/payments/orders/:orderId — the buyer's own order; others get 404 (ownership hidden). */
async function getOrder(orderId: string, buyer: AuthUser): Promise<ServiceResult<{ order: OrderView }>> {
    if (!ObjectId.isValid(orderId) || orderId.length !== 24) return fail(404, "NOT_FOUND", "Order not found.");

    const order = await orderCollection.findOne({ _id: new ObjectId(orderId), buyerId: buyer.userId });
    if (order === null) return fail(404, "NOT_FOUND", "Order not found.");

    const products = await productCollection
        .find({ _id: { $in: order.items.map((item) => item.productId) } }, { projection: { slug: 1, thumbnail: 1 } })
        .toArray();
    const byId = new Map(products.map((product) => [String(product._id), product]));

    return {
        ok: true,
        data: {
            order: {
                id: String(order._id),
                status: order.status,
                items: order.items.map((item) => ({
                    productId: String(item.productId),
                    slug: byId.get(String(item.productId))?.slug ?? null,
                    thumbnail: byId.get(String(item.productId))?.thumbnail ?? null,
                    title: item.titleSnapshot,
                    price: item.priceSnapshot,
                })),
                // Orders made before subtotal/discount existed: the total stands in.
                subtotal: order.subtotal ?? order.total,
                discount: order.discount ?? { amount: 0, currency: order.total.currency },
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

const toMoney = (value: string | undefined, currency: string | undefined) =>
    value !== undefined && currency && Number.isFinite(Number(value))
        ? { amount: Math.round(Number(value) * 100), currency }
        : null;

/**
 * Verifies a payment with the SSLCommerz validation API and marks the order
 * paid exactly once (ADR-04, S-05). Used by both the browser success callback
 * and the server-to-server IPN. A late payment also upgrades a failed or
 * cancelled order (E-12); a paid order is never changed.
 */
async function confirmPayment(body: unknown, source: "success" | "ipn"): Promise<CallbackOutcome> {
    const { tranId, valId } = readIds(body);
    if (tranId === null || valId === null) {
        console.warn("Payment confirm NO_OP: missing or invalid tran_id/val_id");
        return { orderId: null, status: null };
    }

    const order = await orderCollection.findOne({ "payment.tranId": tranId });
    if (order === null) {
        console.warn("Payment confirm NO_OP: unknown tran_id", { tranId });
        return { orderId: null, status: null };
    }
    const orderId = String(order._id);
    if (order.status === "paid") {
        await logPayment({ tranId }, source, "Already paid; nothing changed.");
        return { orderId, status: "paid" };
    }

    const sslcz = gateway();
    if (sslcz === null) return { orderId, status: order.status };

    // SSLCommerz settles in BDT: `amount`/`currency` are the BDT settlement and
    // `currency_amount`/`currency_type` are what we charged (USD).
    const validation = await sslcz.validate({ val_id: valId }).catch(() => null);
    const chargedCurrency = validation?.currency_type ?? validation?.currency;
    const chargedAmount = validation?.currency_amount ?? validation?.amount;
    const verified =
        validation !== null &&
        (validation.status === "VALID" || validation.status === "VALIDATED") &&
        validation.tran_id === tranId &&
        chargedCurrency === order.total.currency &&
        Math.round(Number(chargedAmount) * 100) === order.total.amount;

    if (!verified) {
        console.error("Payment confirm NO_OP: validation failed", { orderId, status: validation?.status });
        await logPayment({ tranId }, "validation_failed", `${source}: gateway said ${cleanNote(validation?.status) ?? "nothing"}`);
        return { orderId, status: order.status };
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

    if (updated.modifiedCount === 1) {
        // Only the request that flipped the order does the follow-up work.
        const productIds = order.items.map((item) => item.productId);
        await Promise.all([
            productCollection.updateMany({ _id: { $in: productIds } }, { $inc: { totalSales: 1 } }),
            removeFromCart(order.buyerId, productIds),
            logPayment({ tranId }, source, order.status === "pending" ? null : `Late payment; order was ${order.status}.`, {
                status: "paid",
                failureReason: null,
                validation: {
                    valId,
                    gatewayStatus: validation.status!,
                    bankTranId: cleanNote(validation.bank_tran_id),
                    cardType: cleanNote(validation.card_type),
                    cardBrand: cleanNote(validation.card_brand),
                    cardIssuer: cleanNote(validation.card_issuer),
                    cardIssuerCountry: cleanNote(validation.card_issuer_country),
                    chargedAmount: order.total,
                    settledAmount: toMoney(validation.amount, cleanNote(validation.currency) ?? undefined),
                    storeAmount: toMoney(validation.store_amount, cleanNote(validation.currency) ?? undefined),
                    currencyRate: Number.isFinite(Number(validation.currency_rate)) ? Number(validation.currency_rate) : null,
                    riskLevel: cleanNote(validation.risk_level),
                    riskTitle: cleanNote(validation.risk_title),
                    gatewayTranDate: cleanNote(validation.tran_date),
                    validatedAt: now,
                },
            }),
        ]);
        if (order.status !== "pending") {
            console.warn("Late payment upgraded order to paid", { orderId, from: order.status });
        }
    }

    return { orderId, status: "paid" };
}

/** Fail / cancel callbacks: only a still-pending order changes (never a paid one). */
async function closePayment(body: unknown, status: "failed" | "cancelled"): Promise<CallbackOutcome> {
    const { tranId } = readIds(body);
    if (tranId === null) return { orderId: null, status: null };

    const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    const reason = cleanNote(record.error) ?? (status === "cancelled" ? "Cancelled by the buyer." : "Payment was not completed.");

    const order = await orderCollection.findOneAndUpdate(
        { "payment.tranId": tranId, status: "pending" },
        { $set: { status, updatedAt: new Date() } },
        { returnDocument: "after" }
    );
    if (order !== null) {
        await logPayment({ tranId }, status === "failed" ? "fail" : "cancel", reason, { status, failureReason: reason });
        return { orderId: String(order._id), status };
    }

    const existing = await orderCollection.findOne({ "payment.tranId": tranId }, { projection: { _id: 1, status: 1 } });
    if (existing) await logPayment({ tranId }, status === "failed" ? "fail" : "cancel", `Ignored; order was ${existing.status}.`);
    return { orderId: existing ? String(existing._id) : null, status: existing?.status ?? null };
}

/**
 * Closes checkouts the buyer abandoned (closed the payment page). Runs on a
 * timer. If SSLCommerz later confirms one of them, confirmPayment still marks it paid.
 */
export async function expireStalePayments(): Promise<number> {
    const now = new Date();
    const stale = await orderCollection
        .find({ status: "pending", createdAt: { $lt: new Date(now.getTime() - PENDING_TTL_MS) } }, { projection: { _id: 1 } })
        .toArray();
    if (stale.length === 0) return 0;

    const ids = stale.map((order) => order._id);
    const closed = await orderCollection.updateMany({ _id: { $in: ids }, status: "pending" }, { $set: { status: "cancelled", updatedAt: now } });
    await paymentCollection.updateMany(
        { orderId: { $in: ids }, status: "initiated" },
        {
            $set: { status: "cancelled", failureReason: "Payment window expired.", updatedAt: now },
            $push: { events: { type: "expired", at: now, note: null } },
        }
    );
    return closed.modifiedCount;
}

export default {
    preview,
    checkout,
    getOrder,
    confirmPayment,
    closePayment,
};
