import type { Request, Response } from "express";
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

export default { getOverview };
