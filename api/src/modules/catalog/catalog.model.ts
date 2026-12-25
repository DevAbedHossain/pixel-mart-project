import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/* ---------- Database document ---------- */

/** Money in minor units (cents) plus a currency code. $15.00 = { amount: 1500, currency: "USD" }. */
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
    /** The admin who last approved, rejected or archived it, and when. Kept when the product goes back to pending. */
    reviewedBy: string | null;
    reviewedAt: Date | null;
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
        { key: { status: 1, deletedAt: 1, totalSales: -1 }, name: "status_sales" },
        { key: { status: 1, deletedAt: 1, "category.slug": 1 }, name: "status_category" },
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

/* ---------- Users (read-only) ---------- */

/** The fields the catalog reads from Better Auth's `user` collection. Never written here. */
export interface UserProfileDoc {
    _id: ObjectId;
    name: string;
    image?: string | null;
    bio?: string | null;
    role: "buyer" | "seller" | "admin";
    status: "active" | "blocked";
    createdAt: Date;
}

export const userCollection = db.collection<UserProfileDoc>("user");

/* ---------- Admin product management ---------- */

/** What an admin sees: the managed view plus who last moderated it and when. */
export interface AdminProductView extends ManagedProductView {
    reviewedBy: { id: string; name: string } | null;
    reviewedAt: Date | null;
}

/** GET /products/admin: one page plus a count per status for the filter tabs. */
export interface AdminProductsPage extends Paged<AdminProductView> {
    counts: Record<"all" | ProductStatus, number>;
}

/* ---------- Public catalog ---------- */

export const CATALOG_SORTS = ["newest", "price_asc", "price_desc", "best_selling"] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

/** Validated explore-page query. Prices are in cents here. */
export interface CatalogQuery {
    page: number;
    limit: number;
    sort: CatalogSort;
    q?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    rating?: number;
    fileType?: FileType;
    seller?: string;
}

/** Product card (explore, home sections, related products). No private fields. */
export interface CatalogItem {
    id: string;
    slug: string;
    name: string;
    category: { name: string; slug: string };
    thumbnail: string;
    price: Money;
    discountPrice: Money | null;
    rating: { average: number; count: number };
    totalSales: number;
    seller: { id: string; name: string };
}

/** Product details page. */
export interface ProductDetails extends Omit<CatalogItem, "seller"> {
    shortDescription: string;
    description: string;
    previewImages: string[];
    fileType: FileType;
    fileSize: number;
    tags: string[];
    seller: { id: string; name: string; image: string | null };
    createdAt: Date;
    updatedAt: Date;
    related: CatalogItem[];
}

export interface CreatorCard {
    id: string;
    name: string;
    image: string | null;
    productCount: number;
    totalSales: number;
}

export interface HomeSections {
    featured: CatalogItem[];
    trending: CatalogItem[];
    recent: CatalogItem[];
    creators: CreatorCard[];
}

export interface SellerProfile {
    id: string;
    name: string;
    image: string | null;
    bio: string | null;
    joinedAt: Date;
    stats: { productCount: number; totalSales: number; averageRating: number };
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
