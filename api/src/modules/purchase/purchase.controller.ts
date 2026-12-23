import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import purchaseService from "./purchase.service.ts";
import type { Paged, ServiceResult } from "./purchase.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

/** Sends `{ success, data }` or the standard error envelope. */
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

/** GET /api/v1/purchases/summary — dashboard stats, recent purchases and downloads. */
async function getSummary(req: Request, res: Response): Promise<void> {
    sendResult(res, await purchaseService.getSummary(authUserOf(res)));
}

/** GET /api/v1/purchases?page=&status= — My Purchases table. */
async function listOrders(req: Request, res: Response): Promise<void> {
    sendPaged(res, await purchaseService.listOrders(req.query as Record<string, unknown>, authUserOf(res)));
}

/** GET /api/v1/purchases/library?page= — products the buyer owns. */
async function getLibrary(req: Request, res: Response): Promise<void> {
    sendPaged(res, await purchaseService.getLibrary(req.query as Record<string, unknown>, authUserOf(res)));
}

/** GET /api/v1/purchases/:orderId — order details and transaction information. */
async function getOrder(req: Request, res: Response): Promise<void> {
    sendResult(res, await purchaseService.getOrder(String(req.params.orderId), authUserOf(res)));
}

/** GET /api/v1/purchases/owns/:productId — { owned, orderId } */
async function ownsProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await purchaseService.ownsProduct(String(req.params.productId), authUserOf(res)));
}

/** POST /api/v1/purchases/library/:productId/download — 5-minute download link. */
async function createDownloadLink(req: Request, res: Response): Promise<void> {
    sendResult(res, await purchaseService.createDownloadLink(String(req.params.productId), authUserOf(res)), 201);
}

/** GET /api/v1/purchases/files/:token — follows a signed link to the file. */
async function download(req: Request, res: Response): Promise<void> {
    const result = await purchaseService.resolveDownload(String(req.params.token));
    if (!result.ok) {
        sendResult(res, result);
        return;
    }
    // The link is personal and short-lived: never cache or leak it onward.
    res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    res.redirect(302, result.data);
}

export default {
    getSummary,
    listOrders,
    getLibrary,
    getOrder,
    ownsProduct,
    createDownloadLink,
    download,
};
