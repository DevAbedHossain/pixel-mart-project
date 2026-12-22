import type { Request, Response } from "express";
import categoryService from "./category.service.ts";
import type { ServiceError } from "./category.model.ts";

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

/** GET /api/v1/categories — public, active only. */
async function listActive(req: Request, res: Response): Promise<void> {
    const result = await categoryService.listActive();
    if (!result.ok) return sendError(res, result);
    res.send({ success: true, data: result.data });
}

/** GET /api/v1/categories/all — Admin, including inactive. */
async function listAll(req: Request, res: Response): Promise<void> {
    const result = await categoryService.listAll();
    if (!result.ok) return sendError(res, result);
    res.send({ success: true, data: result.data });
}

/** POST /api/v1/categories — Admin. Body: { name, description?, isActive? } */
async function create(req: Request, res: Response): Promise<void> {
    const result = await categoryService.create(req.body);
    if (!result.ok) return sendError(res, result);
    res.status(201).send({ success: true, data: result.data });
}

/** PATCH /api/v1/categories/:id — Admin. Body: any of { name, description, isActive } */
async function update(req: Request, res: Response): Promise<void> {
    const result = await categoryService.update(String(req.params.id), req.body);
    if (!result.ok) return sendError(res, result);
    res.send({ success: true, data: result.data });
}

export default {
    listActive,
    listAll,
    create,
    update,
};
