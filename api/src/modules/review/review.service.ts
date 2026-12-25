import { ObjectId } from "mongodb";
import type { AuthUser } from "../identity/auth.guard.ts";
import { productCollection } from "../catalog/catalog.model.ts";
import { orderCollection } from "../payment/payment.model.ts";
import {
    reviewCollection,
    VISIBLE_REVIEW,
    type LatestReviewView,
    type MyReviewStatus,
    type MyReviewsView,
    type Paged,
    type Review,
    type ReviewView,
    type ReviewWriteResult,
    type SellerReviewsPage,
    type ServiceResult,
    type ValidationIssue,
} from "./review.model.ts";

/* ---------- Rules ---------- */

const COMMENT_MIN = 10;
const COMMENT_MAX = 1000;
const PAGE_SIZE = 5;
const SELLER_PAGE_SIZE = 10;
const LATEST_DEFAULT = 4;
const LATEST_MAX = 12;
const REVIEW_FIELDS = ["rating", "comment"];

const fail = (status: number, code: string, message: string, details?: ValidationIssue[]): ServiceResult<never> => ({
    ok: false,
    status,
    code,
    message,
    ...(details?.length ? { details } : {}),
});

const invalid = (details: ValidationIssue[]) => fail(400, "VALIDATION_ERROR", "Some fields are invalid.", details);

/* ---------- Helpers ---------- */

function parseId(id: string): ObjectId | null {
    return /^[a-f0-9]{24}$/i.test(id) ? new ObjectId(id) : null;
}

function toView(review: Review): ReviewView {
    return {
        id: String(review._id),
        rating: review.rating,
        comment: review.comment,
        reviewer: { name: review.buyerName, image: review.buyerImage },
        createdAt: review.createdAt,
        updatedAt: review.updatedAt,
    };
}

/** Public products only: approved and not deleted. */
const visibleProduct = (productId: ObjectId) =>
    productCollection.findOne({ _id: productId, status: "approved", deletedAt: null }, { projection: { _id: 1, sellerId: 1 } });

/** True when the buyer has a paid order containing the product. */
async function hasPurchased(buyerId: string, productId: ObjectId): Promise<boolean> {
    const order = await orderCollection.findOne({ buyerId, status: "paid", "items.productId": productId }, { projection: { _id: 1 } });
    return order !== null;
}

/**
 * Recalculates the product's average rating and review count with an aggregation
 * and stores them on the product, so cards, filters and sorting stay fast.
 */
export async function refreshProductRating(productId: ObjectId): Promise<{ average: number; count: number }> {
    const [stats] = await reviewCollection
        .aggregate<{ average: number; count: number }>([
            { $match: { productId, ...VISIBLE_REVIEW } },
            { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
        ])
        .toArray();
    const rating = { average: stats ? Math.round(stats.average * 10) / 10 : 0, count: stats?.count ?? 0 };
    await productCollection.updateOne({ _id: productId }, { $set: { rating } });
    return rating;
}

function validateReview(body: unknown, partial: boolean): { values: Partial<Pick<Review, "rating" | "comment">>; issues: ValidationIssue[] } {
    const issues: ValidationIssue[] = [];
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return { values: {}, issues: [{ field: "", code: "INVALID_BODY", message: "Body must be a JSON object." }] };
    }
    const record = body as Record<string, unknown>;
    for (const key of Object.keys(record)) {
        if (!REVIEW_FIELDS.includes(key)) issues.push({ field: key, code: "UNKNOWN_FIELD", message: "Unknown field." });
    }

    const values: Partial<Pick<Review, "rating" | "comment">> = {};
    if (!partial || record.rating !== undefined) {
        const rating = record.rating;
        if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
            issues.push({ field: "rating", code: "INVALID_FIELD", message: "Rating must be a whole number from 1 to 5." });
        } else values.rating = rating;
    }
    if (!partial || record.comment !== undefined) {
        const comment = typeof record.comment === "string" ? record.comment.trim() : "";
        if (comment.length < COMMENT_MIN || comment.length > COMMENT_MAX) {
            issues.push({ field: "comment", code: "INVALID_FIELD", message: `Comment must be ${COMMENT_MIN}–${COMMENT_MAX} characters.` });
        } else values.comment = comment;
    }
    if (partial && issues.length === 0 && Object.keys(values).length === 0) {
        issues.push({ field: "", code: "EMPTY_UPDATE", message: "Send a rating or a comment to update." });
    }
    return { values, issues };
}

/* ---------- Public ---------- */

/** GET /api/v1/reviews/product/:productId — newest first, paginated. */
async function listProductReviews(productIdRaw: string, rawPage: unknown): Promise<ServiceResult<Paged<ReviewView>>> {
    const productId = parseId(productIdRaw);
    if (productId === null || (await visibleProduct(productId)) === null) return fail(404, "NOT_FOUND", "Product not found.");

    const pageNumber = Number(rawPage ?? 1);
    if (!Number.isInteger(pageNumber) || pageNumber < 1) {
        return invalid([{ field: "page", code: "INVALID_FIELD", message: "page must be a whole number of 1 or more." }]);
    }

    const [rows, total] = await Promise.all([
        reviewCollection
            .find({ productId, ...VISIBLE_REVIEW })
            .sort({ createdAt: -1, _id: -1 })
            .skip((pageNumber - 1) * PAGE_SIZE)
            .limit(PAGE_SIZE)
            .toArray(),
        reviewCollection.countDocuments({ productId, ...VISIBLE_REVIEW }),
    ]);

    return {
        ok: true,
        data: { items: rows.map(toView), meta: { total, page: pageNumber, totalPages: Math.ceil(total / PAGE_SIZE), pageSize: PAGE_SIZE } },
    };
}

/** GET /api/v1/reviews/latest — the newest reviews of public products, for the home page. */
async function latestReviews(rawLimit: unknown): Promise<ServiceResult<LatestReviewView[]>> {
    const limit = rawLimit === undefined ? LATEST_DEFAULT : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > LATEST_MAX) {
        return invalid([{ field: "limit", code: "INVALID_FIELD", message: `limit must be a whole number from 1 to ${LATEST_MAX}.` }]);
    }

    const rows = await reviewCollection
        .aggregate<Review & { product: { name: string; slug: string } }>([
            { $match: VISIBLE_REVIEW },
            { $sort: { createdAt: -1, _id: -1 } },
            { $limit: limit * 3 },
            {
                $lookup: {
                    from: "products",
                    localField: "productId",
                    foreignField: "_id",
                    as: "product",
                    pipeline: [{ $match: { status: "approved", deletedAt: null } }, { $project: { name: 1, slug: 1 } }],
                },
            },
            { $unwind: "$product" },
            { $limit: limit },
        ])
        .toArray();

    return { ok: true, data: rows.map((row) => ({ ...toView(row), product: { name: row.product.name, slug: row.product.slug } })) };
}

/* ---------- Buyer ---------- */

/** GET /api/v1/reviews/product/:productId/me — the buyer's review and whether they may write one. */
async function myReviewStatus(productIdRaw: string, buyer: AuthUser): Promise<ServiceResult<MyReviewStatus>> {
    const productId = parseId(productIdRaw);
    if (productId === null || (await visibleProduct(productId)) === null) return fail(404, "NOT_FOUND", "Product not found.");

    const [mine, purchased] = await Promise.all([
        reviewCollection.findOne({ productId, buyerId: buyer.userId }),
        hasPurchased(buyer.userId, productId),
    ]);

    // A removed review can't be edited or replaced; the buyer sees why it was removed.
    if (mine?.removal) {
        return { ok: true, data: { canReview: false, reason: `An admin removed your review: ${mine.removal.reason}`, review: null } };
    }

    return {
        ok: true,
        data: {
            canReview: !mine && purchased,
            reason: mine ? null : purchased ? null : "Only buyers who purchased this product can review it.",
            review: mine ? toView(mine) : null,
        },
    };
}

/** POST /api/v1/reviews/product/:productId — one review per purchased product. */
async function createReview(productIdRaw: string, body: unknown, buyer: AuthUser): Promise<ServiceResult<ReviewWriteResult>> {
    const productId = parseId(productIdRaw);
    if (productId === null) return fail(404, "NOT_FOUND", "Product not found.");

    const { values, issues } = validateReview(body, false);
    if (issues.length > 0) return invalid(issues);

    const product = await visibleProduct(productId);
    if (product === null) return fail(404, "NOT_FOUND", "Product not found.");
    if (product.sellerId === buyer.userId) return fail(403, "FORBIDDEN", "You can't review your own product.");
    if (!(await hasPurchased(buyer.userId, productId))) {
        return fail(403, "NOT_PURCHASED", "Only buyers who purchased this product can review it.");
    }

    const now = new Date();
    const review: Omit<Review, "_id"> = {
        productId,
        buyerId: buyer.userId,
        buyerName: buyer.name,
        buyerImage: buyer.image,
        rating: values.rating!,
        comment: values.comment!,
        createdAt: now,
        updatedAt: now,
    };

    try {
        const { insertedId } = await reviewCollection.insertOne(review as Review);
        const productRating = await refreshProductRating(productId);
        return { ok: true, data: { review: toView({ ...review, _id: insertedId }), productRating } };
    } catch (error) {
        // The unique index stops a second review, even from two requests at once.
        if ((error as { code?: number }).code === 11000) {
            return fail(409, "ALREADY_REVIEWED", "You've already reviewed this product. Edit your review instead.");
        }
        throw error;
    }
}

/**
 * GET /api/v1/reviews/me — the buyer's own reviews (newest first) and the
 * purchased products still waiting for a review (brief: My Reviews).
 */
async function myReviews(buyer: AuthUser): Promise<ServiceResult<MyReviewsView>> {
    const [reviews, orders] = await Promise.all([
        reviewCollection.find({ buyerId: buyer.userId }).sort({ createdAt: -1 }).toArray(),
        orderCollection
            .find({ buyerId: buyer.userId, status: "paid" }, { projection: { items: 1, paidAt: 1, createdAt: 1 } })
            .sort({ paidAt: 1 })
            .toArray(),
    ]);

    // First purchase date per product.
    const purchasedAt = new Map<string, Date>();
    for (const order of orders) {
        for (const item of order.items) {
            const key = String(item.productId);
            if (!purchasedAt.has(key)) purchasedAt.set(key, order.paidAt ?? order.createdAt);
        }
    }

    const productIds = [...new Set([...reviews.map((r) => String(r.productId)), ...purchasedAt.keys()])].map((id) => new ObjectId(id));
    const products = await productCollection
        .find(
            { _id: { $in: productIds } },
            { projection: { name: 1, slug: 1, thumbnail: 1, sellerId: 1, sellerName: 1, status: 1, deletedAt: 1 } }
        )
        .toArray();
    const byId = new Map(products.map((product) => [String(product._id), product]));
    const isPublic = (product: (typeof products)[number] | undefined) =>
        product !== undefined && product.status === "approved" && product.deletedAt === null;

    const reviewed = new Set(reviews.map((review) => String(review.productId)));
    const toReview = [...purchasedAt.entries()]
        .filter(([id]) => !reviewed.has(id))
        .map(([id, date]) => ({ product: byId.get(id), date }))
        // Same rule as createReview: only public products, never one's own.
        .filter(({ product }) => isPublic(product) && product!.sellerId !== buyer.userId)
        .map(({ product, date }) => ({
            productId: String(product!._id),
            name: product!.name,
            slug: product!.slug,
            thumbnail: product!.thumbnail,
            sellerName: product!.sellerName,
            purchasedAt: date,
        }))
        .sort((a, b) => b.purchasedAt.getTime() - a.purchasedAt.getTime());

    // Stats count the reviews still published; removed ones stay listed with the admin's reason.
    const published = reviews.filter((review) => !review.removal);
    const total = published.reduce((sum, review) => sum + review.rating, 0);
    return {
        ok: true,
        data: {
            stats: { count: published.length, averageGiven: published.length ? Math.round((total / published.length) * 10) / 10 : 0 },
            reviews: reviews.map((review) => {
                const product = byId.get(String(review.productId));
                return {
                    id: String(review._id),
                    rating: review.rating,
                    comment: review.comment,
                    createdAt: review.createdAt,
                    updatedAt: review.updatedAt,
                    product: {
                        id: String(review.productId),
                        name: product?.name ?? "Removed product",
                        slug: isPublic(product) ? product!.slug : null,
                        thumbnail: product?.thumbnail ?? null,
                    },
                    removal: review.removal ? { reason: review.removal.reason, removedAt: review.removal.removedAt } : null,
                };
            }),
            toReview,
        },
    };
}

const isRemoved = async (id: ObjectId, buyer: AuthUser) =>
    (await reviewCollection.countDocuments({ _id: id, buyerId: buyer.userId, removal: { $ne: null } })) > 0;
const removedError = () => fail(409, "REVIEW_REMOVED", "An admin removed this review, so it can't be changed.");

/** PATCH /api/v1/reviews/:id — the buyer edits their own review. */
async function updateReview(idRaw: string, body: unknown, buyer: AuthUser): Promise<ServiceResult<ReviewWriteResult>> {
    const id = parseId(idRaw);
    if (id === null) return fail(404, "NOT_FOUND", "Review not found.");

    const { values, issues } = validateReview(body, true);
    if (issues.length > 0) return invalid(issues);

    // Filtering by buyerId means another buyer's review is simply "not found".
    const updated = await reviewCollection.findOneAndUpdate(
        { _id: id, buyerId: buyer.userId, ...VISIBLE_REVIEW },
        { $set: { ...values, buyerName: buyer.name, buyerImage: buyer.image, updatedAt: new Date() } },
        { returnDocument: "after" }
    );
    if (updated === null) return (await isRemoved(id, buyer)) ? removedError() : fail(404, "NOT_FOUND", "Review not found.");

    const productRating = await refreshProductRating(updated.productId);
    return { ok: true, data: { review: toView(updated), productRating } };
}

/** DELETE /api/v1/reviews/:id — the buyer deletes their own review. */
async function deleteReview(idRaw: string, buyer: AuthUser): Promise<ServiceResult<ReviewWriteResult>> {
    const id = parseId(idRaw);
    if (id === null) return fail(404, "NOT_FOUND", "Review not found.");

    // A removed review stays: deleting it would let the buyer post the same review again.
    const deleted = await reviewCollection.findOneAndDelete({ _id: id, buyerId: buyer.userId, ...VISIBLE_REVIEW });
    if (deleted === null) return (await isRemoved(id, buyer)) ? removedError() : fail(404, "NOT_FOUND", "Review not found.");

    const productRating = await refreshProductRating(deleted.productId);
    return { ok: true, data: { review: null, productRating } };
}

/* ---------- Seller ---------- */

/**
 * GET /api/v1/reviews/seller?page=&productId=&rating= — reviews of the seller's own
 * products (any status, deleted ones excluded). Sellers can read, never edit or delete.
 */
async function sellerReviews(query: Record<string, unknown>, seller: AuthUser): Promise<ServiceResult<SellerReviewsPage>> {
    const issues: ValidationIssue[] = [];
    const page = query.page === undefined || query.page === "" ? 1 : Number(query.page);
    if (!Number.isInteger(page) || page < 1 || page > 10_000) {
        issues.push({ field: "page", code: "INVALID_FIELD", message: "page must be a whole number of 1 or more." });
    }
    const rating = query.rating === undefined || query.rating === "" ? undefined : Number(query.rating);
    if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
        issues.push({ field: "rating", code: "INVALID_FIELD", message: "rating must be a whole number from 1 to 5." });
    }
    const productId = query.productId === undefined || query.productId === "" ? undefined : parseId(String(query.productId));
    if (productId === null) issues.push({ field: "productId", code: "INVALID_FIELD", message: "productId must be a product id." });
    if (issues.length > 0) return fail(400, "VALIDATION_ERROR", "Some query values are invalid.", issues);

    const products = await productCollection
        .find({ sellerId: seller.userId, deletedAt: null }, { projection: { name: 1, slug: 1, thumbnail: 1, status: 1 } })
        .toArray();
    const productById = new Map(products.map((product) => [String(product._id), product]));
    const ownIds = products.map((product) => product._id);

    // A product id that isn't the seller's matches nothing, instead of leaking another seller's reviews.
    const scope = productId ? (productById.has(String(productId)) ? [productId] : []) : ownIds;
    const filter = { productId: { $in: scope }, ...VISIBLE_REVIEW, ...(rating ? { rating } : {}) };

    const [rows, total, byRating, byProduct] = await Promise.all([
        reviewCollection
            .find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * SELLER_PAGE_SIZE)
            .limit(SELLER_PAGE_SIZE)
            .toArray(),
        reviewCollection.countDocuments(filter),
        reviewCollection
            .aggregate<{ _id: number; count: number }>([{ $match: { productId: { $in: ownIds }, ...VISIBLE_REVIEW } }, { $group: { _id: "$rating", count: { $sum: 1 } } }])
            .toArray(),
        reviewCollection
            .aggregate<{ _id: ObjectId; count: number }>([{ $match: { productId: { $in: ownIds }, ...VISIBLE_REVIEW } }, { $group: { _id: "$productId", count: { $sum: 1 } } }])
            .toArray(),
    ]);

    const distribution = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
    let count = 0;
    let sum = 0;
    for (const row of byRating) {
        distribution[String(row._id) as keyof typeof distribution] = row.count;
        count += row.count;
        sum += row._id * row.count;
    }

    return {
        ok: true,
        data: {
            items: rows.map((review) => {
                const product = productById.get(String(review.productId));
                return {
                    ...toView(review),
                    product: {
                        id: String(review.productId),
                        name: product?.name ?? "Product",
                        slug: product?.status === "approved" ? product.slug : null,
                        thumbnail: product?.thumbnail ?? null,
                    },
                };
            }),
            meta: { total, page, pageSize: SELLER_PAGE_SIZE, totalPages: Math.ceil(total / SELLER_PAGE_SIZE) },
            summary: { count, average: count ? Math.round((sum / count) * 10) / 10 : 0, distribution },
            products: byProduct
                .map((row) => ({ id: String(row._id), name: productById.get(String(row._id))?.name ?? "Product", count: row.count }))
                .sort((a, b) => a.name.localeCompare(b.name)),
        },
    };
}

export default {
    sellerReviews,
    listProductReviews,
    latestReviews,
    myReviewStatus,
    myReviews,
    createReview,
    updateReview,
    deleteReview,
};
