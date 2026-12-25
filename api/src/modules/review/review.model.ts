import type { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

/* ---------- Database document ---------- */

/**
 * Product review (one of the six collections).
 * One review per buyer per product, only for products the buyer has paid for.
 * The reviewer's name and photo are copied in so lists need no user lookup.
 */
export interface Review {
    _id: ObjectId;
    productId: ObjectId;
    buyerId: string;
    buyerName: string;
    buyerImage: string | null;
    /** Whole stars, 1–5. */
    rating: number;
    comment: string;
    /** Set when an admin removes the review for breaking the rules; hidden everywhere but kept for the record. */
    removal?: ReviewRemoval | null;
    createdAt: Date;
    updatedAt: Date;
}

/** Admin moderation (brief: remove reviews that violate platform rules, with a reason). */
export interface ReviewRemoval {
    reason: string;
    removedBy: string;
    removedAt: Date;
}

export const reviewCollection = db.collection<Review>("reviews");

/** Reviews that count: not removed by an admin. `null` also matches reviews written before `removal` existed. */
export const VISIBLE_REVIEW = { removal: null } as const;

export async function createReviewIndexes(): Promise<void> {
    await reviewCollection.createIndexes([
        // One review per buyer per product; also serves "my review for this product".
        { key: { productId: 1, buyerId: 1 }, name: "uniq_product_buyer", unique: true },
        // Product page list, newest first.
        { key: { productId: 1, createdAt: -1 }, name: "product_created" },
        // Home page "latest reviews".
        { key: { createdAt: -1 }, name: "created" },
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

export interface Paged<T> {
    items: T[];
    meta: { total: number; page: number; totalPages: number; pageSize: number };
}

/* ---------- Responses ---------- */

export interface ReviewView {
    id: string;
    rating: number;
    comment: string;
    reviewer: { name: string; image: string | null };
    createdAt: Date;
    updatedAt: Date;
}

/** GET /reviews/latest: a review with the product it belongs to. */
export interface LatestReviewView extends ReviewView {
    product: { name: string; slug: string };
}

/** GET /reviews/product/:productId/me */
export interface MyReviewStatus {
    /** True when the buyer may write a review now (owns the product and hasn't reviewed it). */
    canReview: boolean;
    /** Why they can't, when canReview is false and they have no review. */
    reason: string | null;
    review: ReviewView | null;
}

/** One of the buyer's reviews, with the product it belongs to (GET /reviews/me). */
export interface MyReviewView {
    id: string;
    rating: number;
    comment: string;
    createdAt: Date;
    updatedAt: Date;
    /** slug is null when the product is no longer public. */
    product: { id: string; name: string; slug: string | null; thumbnail: string | null };
    /** Set when an admin removed it; the buyer sees why and can no longer edit or delete it. */
    removal: { reason: string; removedAt: Date } | null;
}

/** A product the buyer paid for and hasn't reviewed yet. */
export interface ReviewableProduct {
    productId: string;
    name: string;
    slug: string;
    thumbnail: string;
    sellerName: string;
    purchasedAt: Date;
}

export interface MyReviewsView {
    stats: { count: number; averageGiven: number };
    reviews: MyReviewView[];
    toReview: ReviewableProduct[];
}

/** Returned after a write, so the page can update the rating without a reload. */
export interface ReviewWriteResult {
    review: ReviewView | null;
    productRating: { average: number; count: number };
}

/** A review of one of the seller's products (GET /reviews/seller). Read-only for the seller. */
export interface SellerReviewView extends ReviewView {
    product: { id: string; name: string; slug: string | null; thumbnail: string | null };
}

/** GET /reviews/seller?page=&productId=&rating= */
export interface SellerReviewsPage {
    items: SellerReviewView[];
    meta: Paged<unknown>["meta"];
    /** Across all the seller's products, ignoring the filters. */
    summary: { count: number; average: number; distribution: Record<"1" | "2" | "3" | "4" | "5", number> };
    /** The seller's products that have reviews, for the product filter. */
    products: { id: string; name: string; count: number }[];
}
