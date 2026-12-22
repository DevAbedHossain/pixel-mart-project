import type { Request, Response } from "express";
import catalogService from "./catalog.service.ts";
import type { ServiceError } from "./catalog.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

/** Sends the standard error envelope (API_STANDARDS.md §3). */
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

/** GET /api/v1/products[?page=&limit=&sort=] */
async function listProducts(req: Request, res: Response): Promise<void> {
    const result = await catalogService.listProducts(req.query as Record<string, unknown>);

    if (!result.ok) {
        sendError(res, result);
        return;
    }

    const { items, meta } = result.data;
    res.status(200).send({ success: true, data: { items }, meta });
}

export default {
    listProducts,
};
