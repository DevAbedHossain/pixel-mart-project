import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/* ---------- Database document ---------- */

/** Money in minor units (paisa) plus a currency code. 1500 taka = { amount: 150000, currency: "BDT" }. */
export interface Money {
    amount: number;
    currency: string;
}

export const PRODUCT_STATUSES = ["pending", "approved", "rejected", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** File types a seller may sell (brief: "Validate ... permitted file types"). */
export const FILE_TYPES = ["ZIP", "RAR", "PDF", "EPUB", "FIG", "PSD", "AI", "SKETCH", "XD", "SVG", "PNG", "PPTX", "KEY", "MP4"] as const;
export type FileType = (typeof FILE_TYPES)[number];

/**
 * Private deliverable. `storageKey` is the seller's private file link: it is
 * only ever sent to the product's seller, admins, and (later) verified purchasers.
 */
export interface ProductFile {
    storageKey: string;
    fileType: FileType;
    /** Bytes. */
    fileSize: number;
}

/** Product document (one of the six collections). */
export interface Product {
    _id: ObjectId;
    /** Unique, URL-friendly; fixed at creation so shared links keep working. */
    slug: string;
    name: string;
    sellerId: string;
    /** Display snapshot so listings need no user lookup. */
    sellerName: string;
    /** Snapshot of the category at the time it was chosen. */
    category: { id: ObjectId; name: string; slug: string };
    shortDescription: string;
    description: string;
    thumbnail: string;
    previewImages: string[];
    file: ProductFile;
    price: Money;
    /** Optional sale price; always lower than `price`. */
    discountPrice: Money | null;
    tags: string[];
    status: ProductStatus;
    /** Required when an admin rejects; shown to the seller. */
    rejectionReason: string | null;
    /** Paid sales count, kept up to date by checkout (best-selling sort, trending). */
    totalSales: number;
    /** Kept up to date by reviews. */
    rating: { average: number; count: number };
    /** Set on delete; deleted products stay for buyers who already own them. */
    deletedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export const productCollection = db.collection<Product>("products");

export async function createProductIndexes(): Promise<void> {
    await productCollection.createIndexes([
        { key: { slug: 1 }, name: "uniq_slug", unique: true },
        { key: { sellerId: 1, deletedAt: 1, createdAt: -1 }, name: "seller_products" },
        { key: { status: 1, deletedAt: 1, createdAt: -1 }, name: "status_created" },
    ]);
}

/* ---------- Service result ---------- */

export interface ValidationIssue {
    field: string;
    code: string;
    message: string;
}

export interface ServiceError {
    status: number;
    code: string;
    message: string;
    details?: ValidationIssue[];
}

export type ServiceResult<T> = { ok: true; data: T } | ({ ok: false } & ServiceError);

/** Pagination meta used by every list (brief: total, page, totalPages, pageSize). */
export interface PageMeta {
    total: number;
    page: number;
    totalPages: number;
    pageSize: number;
}

export interface Paged<T> {
    items: T[];
    meta: PageMeta;
}

/* ---------- Public catalog list ---------- */

export type CatalogSort = "newest" | "price_asc" | "price_desc";

export interface CatalogQuery {
    page: number;
    limit: number;
    sort: CatalogSort;
}

export interface CatalogItem {
    id: string;
    slug: string;
    name: string;
    category: { name: string; slug: string };
    thumbnail: string;
    price: Money;
    discountPrice: Money | null;
    rating: { average: number; count: number };
    seller: { id: string; name: string };
}

/* ---------- Seller and admin views ---------- */

/** Full product as its seller or an admin sees it, including the private file link. */
export interface ManagedProductView {
    id: string;
    slug: string;
    name: string;
    seller: { id: string; name: string };
    category: { id: string; name: string; slug: string };
    shortDescription: string;
    description: string;
    thumbnail: string;
    previewImages: string[];
    fileUrl: string;
    fileType: FileType;
    fileSize: number;
    price: Money;
    discountPrice: Money | null;
    tags: string[];
    status: ProductStatus;
    rejectionReason: string | null;
    totalSales: number;
    rating: { average: number; count: number };
    createdAt: Date;
    updatedAt: Date;
}
