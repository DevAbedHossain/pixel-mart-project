import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import reviewService from "./review.service.ts";
import type { Paged, ServiceResult } from "./review.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

/** Sends `{ success, data }` (paged lists add `meta`) or the standard error envelope. */
function sendResult<T>(res: Response, result: ServiceResult<T>, status = 200): void {
    if (!result.ok) {
        res.status(result.status).send({
            success: false,
            error: {
                code: result.code,
                message: result.message,
                ...(result.details ? { details: result.details } : {}),
                requestId: requestIdOf(res),
            },
        });
        return;
    }
    res.status(status).send({ success: true, data: result.data });
}

function sendPaged<T>(res: Response, result: ServiceResult<Paged<T>>): void {
    if (!result.ok) return sendResult(res, result);
    res.send({ success: true, data: { items: result.data.items }, meta: result.data.meta });
}

/** Set by verifyToken. */
const authUserOf = (res: Response) => res.locals.authUser as AuthUser;

/** GET /api/v1/reviews/latest?limit= */
async function latestReviews(req: Request, res: Response): Promise<void> {
    sendResult(res, await reviewService.latestReviews(req.query.limit));
}

/** GET /api/v1/reviews/product/:productId?page= */
async function listProductReviews(req: Request, res: Response): Promise<void> {
    sendPaged(res, await reviewService.listProductReviews(String(req.params.productId), req.query.page));
}

/** GET /api/v1/reviews/product/:productId/me */
async function myReviewStatus(req: Request, res: Response): Promise<void> {
    sendResult(res, await reviewService.myReviewStatus(String(req.params.productId), authUserOf(res)));
}

/** GET /api/v1/reviews/me — the buyer's reviews and products waiting for one. */
async function myReviews(req: Request, res: Response): Promise<void> {
    sendResult(res, await reviewService.myReviews(authUserOf(res)));
}

/** GET /api/v1/reviews/seller?page=&productId=&rating= — reviews of the seller's products. */
async function sellerReviews(req: Request, res: Response): Promise<void> {
    const result = await reviewService.sellerReviews(req.query as Record<string, unknown>, authUserOf(res));
    if (!result.ok) return sendResult(res, result);
    const { meta, ...data } = result.data;
    res.send({ success: true, data, meta });
}

/** POST /api/v1/reviews/product/:productId — Body: { rating, comment } */
async function createReview(req: Request, res: Response): Promise<void> {
    sendResult(res, await reviewService.createReview(String(req.params.productId), req.body, authUserOf(res)), 201);
}

/** PATCH /api/v1/reviews/:id — Body: { rating?, comment? } */
async function updateReview(req: Request, res: Response): Promise<void> {
    sendResult(res, await reviewService.updateReview(String(req.params.id), req.body, authUserOf(res)));
}

/** DELETE /api/v1/reviews/:id */
async function deleteReview(req: Request, res: Response): Promise<void> {
    sendResult(res, await reviewService.deleteReview(String(req.params.id), authUserOf(res)));
}

export default {
    latestReviews,
    listProductReviews,
    myReviewStatus,
    myReviews,
    sellerReviews,
    createReview,
    updateReview,
    deleteReview,
};
