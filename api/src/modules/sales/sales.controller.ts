import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import salesService from "./sales.service.ts";
import type { SalesPage, ServiceResult } from "./sales.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

/** Sends `{ success, data }` or the standard error envelope. */
function sendResult<T>(res: Response, result: ServiceResult<T>): void {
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
    res.send({ success: true, data: result.data });
}

/** Set by verifyToken. */
const authUserOf = (res: Response) => res.locals.authUser as AuthUser;

/** GET /api/v1/sales/overview — Seller Dashboard Overview numbers and charts. */
async function getOverview(req: Request, res: Response): Promise<void> {
    sendResult(res, await salesService.getOverview(authUserOf(res)));
}

/** GET /api/v1/sales?page=&productId= — sold items; `meta` sits beside `data` like every paged list. */
async function listSales(req: Request, res: Response): Promise<void> {
    const result: ServiceResult<SalesPage> = await salesService.listSales(req.query as Record<string, unknown>, authUserOf(res));
    if (!result.ok) return sendResult(res, result);
    const { meta, ...data } = result.data;
    res.send({ success: true, data, meta });
}

/** GET /api/v1/sales/earnings — totals and monthly earnings history. */
async function getEarnings(req: Request, res: Response): Promise<void> {
    sendResult(res, await salesService.getEarnings(authUserOf(res)));
}

export default { getOverview, listSales, getEarnings };
