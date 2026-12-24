import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import adminService from "./admin.service.ts";
import type { ServiceResult } from "./admin.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

/** Sends `{ success, data }` or the standard error envelope. */
function sendResult<T>(res: Response, result: ServiceResult<T>): void {
    if (!result.ok) {
        res.status(result.status).send({
            success: false,
            error: { code: result.code, message: result.message, requestId: requestIdOf(res) },
        });
        return;
    }
    res.send({ success: true, data: result.data });
}

/** GET /api/v1/admin/overview — platform totals, monthly revenue, registrations, categories, approval queue. */
async function getOverview(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.getOverview());
}

/** GET /api/v1/admin/profile — the signed-in admin's account and moderation activity. */
async function getProfile(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.getProfile(res.locals.authUser as AuthUser));
}

export default { getOverview, getProfile };
