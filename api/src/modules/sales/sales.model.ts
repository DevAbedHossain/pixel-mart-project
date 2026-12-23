import type { Money, ProductStatus } from "../catalog/catalog.model.ts";

/*
 * No collection of its own: a seller's sales are the items of paid orders
 * (`orders`) whose sellerId is the seller. Commission and net earnings are
 * fixed on each order item at checkout (10% / 90%).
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

export interface PageMeta {
    total: number;
    page: number;
    totalPages: number;
    pageSize: number;
}

/* ---------- Responses ---------- */

/** One calendar month (Asia/Dhaka), e.g. "2026-12". Months without sales are included as zero. */
export interface MonthPoint {
    month: string;
    sales: number;
    gross: Money;
    commission: Money;
    earnings: Money;
}

export interface BestSeller {
    productId: string;
    name: string;
    slug: string | null;
    thumbnail: string | null;
    status: ProductStatus | "deleted";
    sales: number;
    gross: Money;
    earnings: Money;
    rating: { average: number; count: number };
}

/** GET /api/v1/sales/overview — Seller Dashboard Overview. */
export interface SellerOverview {
    products: { total: number; approved: number; pending: number; rejected: number; archived: number };
    sales: { count: number; gross: Money; commission: Money; earnings: Money };
    rating: { average: number; count: number };
    /** Last 12 months, oldest first. */
    monthly: MonthPoint[];
    bestSellers: BestSeller[];
}

/** One sold order item (brief: Order ID, Product, Purchase Date, Quantity, Gross, Commission, Net). */
export interface SaleRow {
    orderId: string;
    productId: string;
    productName: string;
    productSlug: string | null;
    thumbnail: string | null;
    purchasedAt: Date;
    quantity: number;
    gross: Money;
    commission: Money;
    net: Money;
}

/** GET /api/v1/sales — the seller's sold items, newest first, with totals for the current filter. */
export interface SalesPage {
    items: SaleRow[];
    meta: PageMeta;
    totals: { count: number; gross: Money; commission: Money; net: Money };
    /** The seller's products that have sales, for the product filter. */
    products: { id: string; name: string }[];
}

/** GET /api/v1/sales/earnings — totals and the month-by-month history. */
export interface SellerEarnings {
    commissionRate: number;
    totals: { sales: number; gross: Money; commission: Money; net: Money };
    thisMonth: { sales: number; gross: Money; net: Money };
    /** Last 12 months for the chart, oldest first. */
    monthly: MonthPoint[];
    /** Every month with sales, newest first. */
    history: MonthPoint[];
}
