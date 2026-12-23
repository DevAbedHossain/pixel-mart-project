import type { Money } from "../catalog/catalog.model.ts";
import type { OrderStatus } from "../payment/payment.model.ts";

/*
 * No collection of its own: purchases are read from `orders` (paid orders are
 * the buyer's entitlements) and downloads are counted on the order item.
 */

/* ---------- Service result ---------- */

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

export interface Paged<T> {
    items: T[];
    meta: { total: number; page: number; totalPages: number; pageSize: number };
}

/* ---------- Statuses shown in My Purchases ---------- */

/** Payment side of an order (brief: "Payment Status"). */
export type PaymentStatus = "paid" | "unpaid" | "failed" | "cancelled";

/** Fulfilment side of an order (brief: "Order Status"). Digital orders complete on payment. */
export type FulfilmentStatus = "completed" | "awaiting_payment" | "failed" | "cancelled";

/* ---------- Responses ---------- */

/** One row of the My Purchases table. */
export interface PurchaseRow {
    id: string;
    purchasedAt: Date;
    products: { productId: string; title: string }[];
    total: Money;
    paymentStatus: PaymentStatus;
    orderStatus: FulfilmentStatus;
}

/** Order details with the transaction information (brief: "view order details and transaction information"). */
export interface PurchaseDetails {
    id: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    orderStatus: FulfilmentStatus;
    items: {
        productId: string;
        slug: string | null;
        thumbnail: string | null;
        title: string;
        seller: { id: string; name: string | null };
        price: Money;
        /** True when the item can be downloaded (paid order). */
        downloadable: boolean;
        downloadCount: number;
        lastDownloadedAt: Date | null;
    }[];
    subtotal: Money;
    discount: Money;
    total: Money;
    transaction: {
        gateway: "SSLCommerz";
        transactionId: string;
        validationId: string | null;
        validatedAt: Date | null;
        /** Card or wallet type as SSLCommerz reports it, e.g. "VISA-Dutch Bangla". Never the card number. */
        method: string | null;
        bankTransactionId: string | null;
        /** Reason the payment failed or was cancelled. */
        failureReason: string | null;
    };
    createdAt: Date;
    paidAt: Date | null;
}

/** One product in the buyer's library (bought and downloadable). */
export interface LibraryItem {
    productId: string;
    orderId: string;
    slug: string;
    name: string;
    thumbnail: string;
    category: { name: string; slug: string };
    seller: { id: string; name: string };
    fileType: string;
    fileSize: number;
    pricePaid: Money;
    purchasedAt: Date;
    downloadCount: number;
    lastDownloadedAt: Date | null;
    /** The seller changed the product after it was bought (optional brief item 5). */
    updatedSincePurchase: boolean;
    productUpdatedAt: Date;
    /** The product is no longer on sale; the buyer keeps access. */
    retired: boolean;
    reviewed: boolean;
}

/** Buyer dashboard overview (brief: /dashboard/buyer). */
export interface PurchaseSummary {
    stats: {
        totalPurchases: number;
        totalSpent: Money;
        downloadableProducts: number;
        totalReviews: number;
    };
    recentPurchases: PurchaseRow[];
    recentDownloads: { productId: string; orderId: string; slug: string; name: string; thumbnail: string; downloadCount: number; lastDownloadedAt: Date; retired: boolean }[];
}

/** POST /purchases/library/:productId/download */
export interface DownloadLink {
    url: string;
    fileName: string;
    expiresAt: Date;
}
