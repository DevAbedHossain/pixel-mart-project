import { createHmac, timingSafeEqual } from "node:crypto";
import { ObjectId, type Filter } from "mongodb";
import { env } from "../../config/env.ts";
import { productCollection, type Money, type Product } from "../catalog/catalog.model.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import { orderCollection, paymentCollection, type Order, type OrderStatus } from "../payment/payment.model.ts";
import { reviewCollection, VISIBLE_REVIEW } from "../review/review.model.ts";
import type {
    DownloadLink,
    FieldIssue,
    FulfilmentStatus,
    LibraryItem,
    Paged,
    PaymentStatus,
    PurchaseDetails,
    PurchaseRow,
    PurchaseSummary,
    ServiceResult,
} from "./purchase.model.ts";

/* ---------- Rules ---------- */

const ORDERS_PAGE_SIZE = 10;
const LIBRARY_PAGE_SIZE = 12;
const RECENT_COUNT = 5;
const CURRENCY = "USD";
const ORDER_STATUSES: readonly OrderStatus[] = ["paid", "pending", "failed", "cancelled"];

/** Download links work for 5 minutes (E-08: a shared link expires quickly). */
const LINK_TTL_SECONDS = 5 * 60;

const fail = (status: number, code: string, message: string, details?: FieldIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details ? { details } : {}),
});

const money = (amount: number): Money => ({ amount, currency: CURRENCY });

const parseId = (id: unknown) => (typeof id === "string" && /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null);

/** Order status → what the My Purchases table shows. */
function statusesOf(status: OrderStatus): { paymentStatus: PaymentStatus; orderStatus: FulfilmentStatus } {
    switch (status) {
        case "paid":
            return { paymentStatus: "paid", orderStatus: "completed" };
        case "pending":
            return { paymentStatus: "unpaid", orderStatus: "awaiting_payment" };
        case "failed":
            return { paymentStatus: "failed", orderStatus: "failed" };
        case "cancelled":
            return { paymentStatus: "cancelled", orderStatus: "cancelled" };
    }
}

function parsePage(raw: unknown, issues: FieldIssue[]): number {
    if (raw === undefined || raw === "") return 1;
    const page = Number(raw);
    if (!Number.isInteger(page) || page < 1 || page > 10_000) {
        issues.push({ field: "page", code: "INVALID_FIELD", message: "page must be a whole number of 1 or more." });
        return 1;
    }
    return page;
}

const meta = (total: number, page: number, pageSize: number) => ({
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
});

function toRow(order: Order): PurchaseRow {
    return {
        id: String(order._id),
        purchasedAt: order.createdAt,
        products: order.items.map((item) => ({ productId: String(item.productId), title: item.titleSnapshot })),
        total: order.total,
        ...statusesOf(order.status),
    };
}

/** The buyer's paid orders, oldest first, so the first one per product is its purchase. */
const paidOrders = (buyerId: string) =>
    orderCollection.find({ buyerId, status: "paid" }).sort({ paidAt: 1, createdAt: 1 }).toArray();

/* ---------- My Purchases ---------- */

/** GET /api/v1/purchases?page=&status= — the buyer's own orders, newest first. */
async function listOrders(query: Record<string, unknown>, buyer: AuthUser): Promise<ServiceResult<Paged<PurchaseRow>>> {
    const issues: FieldIssue[] = [];
    const page = parsePage(query.page, issues);

    const status = query.status;
    if (status !== undefined && status !== "" && !ORDER_STATUSES.includes(status as OrderStatus)) {
        issues.push({ field: "status", code: "INVALID_FIELD", message: `status must be one of: ${ORDER_STATUSES.join(", ")}.` });
    }
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some query values are invalid.", issues);

    const filter: Filter<Order> = { buyerId: buyer.userId };
    if (status) filter.status = status as OrderStatus;

    const [orders, total] = await Promise.all([
        orderCollection
            .find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * ORDERS_PAGE_SIZE)
            .limit(ORDERS_PAGE_SIZE)
            .toArray(),
        orderCollection.countDocuments(filter),
    ]);

    return { ok: true, data: { items: orders.map(toRow), meta: meta(total, page, ORDERS_PAGE_SIZE) } };
}

/** GET /api/v1/purchases/:orderId — one of the buyer's orders; anyone else's is a 404. */
async function getOrder(orderIdParam: string, buyer: AuthUser): Promise<ServiceResult<{ order: PurchaseDetails }>> {
    const orderId = parseId(orderIdParam);
    if (orderId === null) return fail(404, "NOT_FOUND", "Order not found.");

    const order = await orderCollection.findOne({ _id: orderId, buyerId: buyer.userId });
    if (order === null) return fail(404, "NOT_FOUND", "Order not found.");

    const [products, payment] = await Promise.all([
        productCollection
            .find({ _id: { $in: order.items.map((item) => item.productId) } }, { projection: { slug: 1, thumbnail: 1, sellerName: 1 } })
            .toArray(),
        paymentCollection.findOne({ orderId: order._id }, { projection: { validation: 1, failureReason: 1 } }),
    ]);
    const byId = new Map(products.map((product) => [String(product._id), product]));
    const paid = order.status === "paid";

    return {
        ok: true,
        data: {
            order: {
                id: String(order._id),
                status: order.status,
                ...statusesOf(order.status),
                items: order.items.map((item) => {
                    const product = byId.get(String(item.productId));
                    return {
                        productId: String(item.productId),
                        slug: product?.slug ?? null,
                        thumbnail: product?.thumbnail ?? null,
                        title: item.titleSnapshot,
                        seller: { id: item.sellerId, name: product?.sellerName ?? null },
                        price: item.priceSnapshot,
                        downloadable: paid && product !== undefined,
                        downloadCount: item.downloadCount ?? 0,
                        lastDownloadedAt: item.lastDownloadedAt ?? null,
                    };
                }),
                subtotal: order.subtotal ?? order.total,
                discount: order.discount ?? money(0),
                total: order.total,
                // Card and wallet details never reach PixelMart; only these ids do.
                transaction: {
                    gateway: "SSLCommerz",
                    transactionId: order.payment.tranId,
                    validationId: order.payment.valId,
                    validatedAt: order.payment.verifiedAt,
                    method: payment?.validation?.cardType ?? null,
                    bankTransactionId: payment?.validation?.bankTranId ?? null,
                    failureReason: paid ? null : (payment?.failureReason ?? null),
                },
                createdAt: order.createdAt,
                paidAt: order.paidAt,
            },
        },
    };
}

/* ---------- Library ---------- */

/** Every product the buyer has paid for, once each, with download info. */
async function buildLibrary(buyerId: string): Promise<LibraryItem[]> {
    const orders = await paidOrders(buyerId);

    // First paid order per product = its purchase.
    const bought = new Map<string, { order: Order; item: Order["items"][number] }>();
    for (const order of orders) {
        for (const item of order.items) {
            const key = String(item.productId);
            if (!bought.has(key)) bought.set(key, { order, item });
        }
    }
    if (bought.size === 0) return [];

    const ids = [...bought.values()].map(({ item }) => item.productId);
    const [products, reviews] = await Promise.all([
        productCollection.find({ _id: { $in: ids } }, { projection: { "file.storageKey": 0 } }).toArray(),
        reviewCollection.find({ buyerId, productId: { $in: ids } }, { projection: { productId: 1 } }).toArray(),
    ]);
    const productById = new Map(products.map((product) => [String(product._id), product as Omit<Product, "file"> & { file: Omit<Product["file"], "storageKey"> }]));
    const reviewed = new Set(reviews.map((review) => String(review.productId)));

    const library: LibraryItem[] = [];
    for (const [productId, { order, item }] of bought) {
        const product = productById.get(productId);
        if (!product) continue; // hard-deleted product: nothing to download
        const purchasedAt = order.paidAt ?? order.createdAt;
        library.push({
            productId,
            orderId: String(order._id),
            slug: product.slug,
            name: product.name,
            thumbnail: product.thumbnail,
            category: { name: product.category.name, slug: product.category.slug },
            seller: { id: product.sellerId, name: product.sellerName },
            fileType: product.file.fileType,
            fileSize: product.file.fileSize,
            pricePaid: item.priceSnapshot,
            purchasedAt,
            downloadCount: item.downloadCount ?? 0,
            lastDownloadedAt: item.lastDownloadedAt ?? null,
            updatedSincePurchase: product.updatedAt > purchasedAt,
            productUpdatedAt: product.updatedAt,
            retired: product.deletedAt !== null || product.status !== "approved",
            reviewed: reviewed.has(productId),
        });
    }

    // Newest purchase first.
    return library.sort((a, b) => b.purchasedAt.getTime() - a.purchasedAt.getTime());
}

/** GET /api/v1/purchases/library?page= — products the buyer owns. */
async function getLibrary(query: Record<string, unknown>, buyer: AuthUser): Promise<ServiceResult<Paged<LibraryItem>>> {
    const issues: FieldIssue[] = [];
    const page = parsePage(query.page, issues);
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some query values are invalid.", issues);

    const library = await buildLibrary(buyer.userId);
    const start = (page - 1) * LIBRARY_PAGE_SIZE;
    return {
        ok: true,
        data: { items: library.slice(start, start + LIBRARY_PAGE_SIZE), meta: meta(library.length, page, LIBRARY_PAGE_SIZE) },
    };
}

/* ---------- Overview ---------- */

/** GET /api/v1/purchases/summary — buyer dashboard numbers, from the buyer's own data only. */
async function getSummary(buyer: AuthUser): Promise<ServiceResult<PurchaseSummary>> {
    const [totals, library, totalReviews, recent] = await Promise.all([
        orderCollection
            .aggregate<{ count: number; spent: number }>([
                { $match: { buyerId: buyer.userId, status: "paid" } },
                { $group: { _id: null, count: { $sum: 1 }, spent: { $sum: "$total.amount" } } },
            ])
            .toArray(),
        buildLibrary(buyer.userId),
        reviewCollection.countDocuments({ buyerId: buyer.userId, ...VISIBLE_REVIEW }),
        orderCollection.find({ buyerId: buyer.userId, status: "paid" }).sort({ paidAt: -1, createdAt: -1 }).limit(RECENT_COUNT).toArray(),
    ]);

    const recentDownloads = library
        .filter((item): item is LibraryItem & { lastDownloadedAt: Date } => item.lastDownloadedAt !== null)
        .sort((a, b) => b.lastDownloadedAt.getTime() - a.lastDownloadedAt.getTime())
        .slice(0, RECENT_COUNT)
        .map(({ productId, orderId, slug, name, thumbnail, downloadCount, lastDownloadedAt, retired }) => ({
            productId,
            orderId,
            slug,
            name,
            thumbnail,
            downloadCount,
            lastDownloadedAt,
            retired,
        }));

    return {
        ok: true,
        data: {
            stats: {
                totalPurchases: totals[0]?.count ?? 0,
                totalSpent: money(totals[0]?.spent ?? 0),
                downloadableProducts: library.length,
                totalReviews,
            },
            recentPurchases: recent.map(toRow),
            recentDownloads,
        },
    };
}

/** GET /api/v1/purchases/owns/:productId — lets the product page show "You own this" up front. */
async function ownsProduct(productIdParam: string, buyer: AuthUser): Promise<ServiceResult<{ owned: boolean; orderId: string | null }>> {
    const productId = parseId(productIdParam);
    if (productId === null) return fail(404, "NOT_FOUND", "Product not found.");
    const order = await entitlement(buyer.userId, productId);
    return { ok: true, data: { owned: order !== null, orderId: order ? String(order._id) : null } };
}

/* ---------- Downloads ---------- */

const b64 = (text: string) => Buffer.from(text).toString("base64url");

/** HMAC with a purpose prefix, so the auth secret's signatures can't be reused elsewhere. */
const sign = (payload: string) =>
    createHmac("sha256", env.better_auth_secret).update(`pixelmart-download:${payload}`).digest("base64url");

/** "<payload>.<signature>"; payload = productId.buyerId.expiresAt(seconds). */
function makeToken(productId: string, buyerId: string, expiresAt: number): string {
    const payload = b64(`${productId}.${buyerId}.${expiresAt}`);
    return `${payload}.${sign(payload)}`;
}

function readToken(token: string): { productId: ObjectId; buyerId: string } | null {
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra !== undefined || token.length > 300) return null;

    const expected = Buffer.from(sign(payload));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

    const [productId, buyerId, expires] = Buffer.from(payload, "base64url").toString().split(".");
    const productObjectId = parseId(productId);
    if (productObjectId === null || !buyerId || !(Number(expires) * 1000 > Date.now())) return null;
    return { productId: productObjectId, buyerId };
}

/** A paid order of this buyer that contains the product (the entitlement). */
const entitlement = (buyerId: string, productId: ObjectId) =>
    orderCollection.findOne({ buyerId, status: "paid", "items.productId": productId }, { sort: { paidAt: 1 } });

/**
 * POST /api/v1/purchases/library/:productId/download — a 5-minute link to the
 * file. Only buyers with a paid order get one; it also records the download.
 */
async function createDownloadLink(productIdParam: string, buyer: AuthUser): Promise<ServiceResult<DownloadLink>> {
    const productId = parseId(productIdParam);
    if (productId === null) return fail(404, "NOT_FOUND", "Product not found.");

    const [order, product] = await Promise.all([
        entitlement(buyer.userId, productId),
        productCollection.findOne({ _id: productId }, { projection: { slug: 1, file: 1 } }),
    ]);
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");
    if (order === null) return fail(403, "NOT_PURCHASED", "Buy this product to download it.");

    const now = new Date();
    await orderCollection.updateOne(
        { _id: order._id },
        { $inc: { "items.$[item].downloadCount": 1 }, $set: { "items.$[item].lastDownloadedAt": now } },
        { arrayFilters: [{ "item.productId": productId }] }
    );

    const expiresAt = Math.floor(now.getTime() / 1000) + LINK_TTL_SECONDS;
    return {
        ok: true,
        data: {
            url: `${env.server_url}/api/v1/purchases/files/${makeToken(String(productId), buyer.userId, expiresAt)}`,
            fileName: `${product.slug}.${product.file.fileType.toLowerCase()}`,
            expiresAt: new Date(expiresAt * 1000),
        },
    };
}

/**
 * GET /api/v1/purchases/files/:token — checks the signed link (and that the
 * purchase still stands), then returns the private file link to redirect to.
 */
async function resolveDownload(token: string): Promise<ServiceResult<string>> {
    const claim = readToken(token);
    if (claim === null) return fail(410, "LINK_EXPIRED", "This download link has expired. Download again from your library.");

    const [order, product] = await Promise.all([
        entitlement(claim.buyerId, claim.productId),
        productCollection.findOne({ _id: claim.productId }, { projection: { "file.storageKey": 1 } }),
    ]);
    if (order === null || product === null) return fail(404, "NOT_FOUND", "File not found.");

    const target = product.file.storageKey;
    if (!/^https?:\/\//i.test(target)) return fail(404, "NOT_FOUND", "File not found.");
    return { ok: true, data: target };
}

export default {
    listOrders,
    getOrder,
    getLibrary,
    getSummary,
    ownsProduct,
    createDownloadLink,
    resolveDownload,
};
