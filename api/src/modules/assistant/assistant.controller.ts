import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import assistantService from "./assistant.service.ts";
import type { ServiceError, ServiceResult } from "./assistant.model.ts";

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

/** Set by verifyToken. */
const authUserOf = (res: Response) => res.locals.authUser as AuthUser;

/** POST /api/v1/assistant/chat — Body: { messages: [{ role: "user" | "assistant", content }] } */
async function chat(req: Request, res: Response): Promise<void> {
    sendResult(res, await assistantService.chat(req.body, authUserOf(res)));
}

export default { chat };
