import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import sellerService from "./seller.service.ts";
import type { ServiceError, ServiceResult } from "./seller.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

/** Sends the standard error envelope. */
function sendError(res: Response, error: ServiceError): void {
    res.status(error.status).send({
        success: false,
        error: {
            code: error.code,
            message: error.message,
            ...(error.details?.length ? { details: error.details } : {}),
            requestId: requestIdOf(res),
        },
    });
}

function sendResult<T>(res: Response, result: ServiceResult<T>, status = 200): void {
    if (!result.ok) return sendError(res, result);

    const data = result.data as unknown;
    // Paged results send meta beside data; anything else (items, counts) stays in data.
    if (typeof data === "object" && data !== null && "items" in data && "meta" in data) {
        const { meta, ...rest } = data as { meta: unknown };
        res.status(status).send({ success: true, data: rest, meta });
        return;
    }
    res.status(status).send({ success: true, data });
}

/** Set by verifyToken. */
const authUserOf = (res: Response) => res.locals.authUser as AuthUser;

/** GET /api/v1/seller-applications/me */
async function getMyApplication(req: Request, res: Response): Promise<void> {
    sendResult(res, await sellerService.getMyApplication(authUserOf(res)));
}

/** POST /api/v1/seller-applications — Body: { storeName, storeDescription, phone, portfolioUrl?, categories?[] } */
async function apply(req: Request, res: Response): Promise<void> {
    sendResult(res, await sellerService.apply(req.body, authUserOf(res)), 201);
}

/** GET /api/v1/seller-applications[?status=&q=&page=&limit=] */
async function listApplications(req: Request, res: Response): Promise<void> {
    sendResult(res, await sellerService.listApplications(req.query as Record<string, unknown>));
}

/** PATCH /api/v1/seller-applications/:userId — Body: { status: "approved" | "rejected", reason? } */
async function reviewApplication(req: Request, res: Response): Promise<void> {
    sendResult(res, await sellerService.reviewApplication(String(req.params.userId), req.body, authUserOf(res)));
}

export default {
    getMyApplication,
    apply,
    listApplications,
    reviewApplication,
};
