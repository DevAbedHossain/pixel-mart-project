import type { Request, Response } from "express";
import faqService from "./faq.service.ts";
import type { ServiceError, ServiceResult } from "./faq.model.ts";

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

function sendResult<T>(res: Response, result: ServiceResult<T>): void {
    if (!result.ok) return sendError(res, result);
    res.send({ success: true, data: result.data });
}

/** GET /api/v1/faq?q=&topic= */
function listFaqs(req: Request, res: Response): void {
    sendResult(res, faqService.listFaqs(req.query as Record<string, unknown>));
}

export default { listFaqs };
