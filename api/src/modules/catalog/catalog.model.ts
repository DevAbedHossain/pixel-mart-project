import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/* ---------- Database document ---------- */

/** Money in minor units (cents/paisa) plus a currency code (ADR-08). */
export interface Money {
    amount: number;
    currency: string;
}

/** Private deliverable. `storageKey` must never reach a client (S-13). */
export interface ProductFile {
    storageKey: string;
    fileName: string;
    size: number;
    mimeType: string;
}

/**
 * Product document as stored in MongoDB (COLLECTION_SCHEMAS.md, DN-03).
 *
 * Provisional: the collection name waits on D-09 (six mandatory collections)
 * and the status values wait on D-10 (product lifecycle).
 */
export interface Product {
    _id: ObjectId;
    slug: string;
    sellerId: string;
    /** Display snapshot so listings need no user lookup. */
    sellerName: string;
    title: string;
    description: string;
    price: Money;
    previewImages: string[];
    file: ProductFile;
    status: "active";
    /** Set on soft delete (D-06). */
    deletedAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
}

export const productCollection = db.collection<Product>("products");

/* ---------- Service result (ERROR_HANDLING.md) ---------- */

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

/* ---------- Catalog list (REQUEST_RESPONSE_CONTRACTS.md, EP-16) ---------- */

export type CatalogSort = "newest" | "price_asc" | "price_desc";

export interface CatalogQuery {
    page: number;
    limit: number;
    sort: CatalogSort;
}

export interface CatalogItem {
    id: string;
    slug: string;
    title: string;
    price: Money;
    previewImage: string | null;
    seller: { id: string; name: string };
}

export interface CatalogPage {
    items: CatalogItem[];
    meta: { page: number; limit: number; total: number; totalPages: number };
}
