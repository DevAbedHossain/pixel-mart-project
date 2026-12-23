import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import catalogService from "./catalog.service.ts";
import type { ServiceError, ServiceResult } from "./catalog.model.ts";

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

/** Sends `{ success, data }`, or `{ success, data: { items }, meta }` for paginated results. */
function sendResult<T>(res: Response, result: ServiceResult<T>, status = 200): void {
    if (!result.ok) return sendError(res, result);

    const data = result.data as unknown;
    if (typeof data === "object" && data !== null && "items" in data && "meta" in data) {
        const { items, meta } = data as { items: unknown; meta: unknown };
        res.status(status).send({ success: true, data: { items }, meta });
        return;
    }
    res.status(status).send({ success: true, data });
}

/** Set by verifyToken. */
const authUserOf = (res: Response) => res.locals.authUser as AuthUser;
const queryOf = (req: Request) => req.query as Record<string, unknown>;
const idOf = (req: Request) => String(req.params.id);

/* ---------- Public ---------- */

/**
 * GET /api/v1/products
 *   ?q=&category=<slug>&minPrice=&maxPrice=(dollars)&rating=(0-5)&fileType=&seller=<id>
 *   &sort=newest|price_asc|price_desc|best_selling&page=&limit=
 */
async function listProducts(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.listProducts(queryOf(req)));
}

/** GET /api/v1/products/home — featured (6), trending, recent, featured creators. */
async function getHomeSections(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.getHomeSections());
}

/** GET /api/v1/products/sellers/:sellerId — public seller profile. */
async function getSellerProfile(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.getSellerProfile(String(req.params.sellerId)));
}

/** GET /api/v1/products/:slug — public product details. */
async function getProductDetails(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.getProductDetails(String(req.params.slug)));
}

/* ---------- Seller ---------- */

/**
 * POST /api/v1/products
 * Body: { name, categoryId, shortDescription, description, thumbnail, previewImages[],
 *         fileUrl, fileType, fileSize (bytes), price (dollars), discountPrice? (dollars), tags[] }
 */
async function createProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.createProduct(req.body, authUserOf(res)), 201);
}

/** GET /api/v1/products/mine[?status=&page=&limit=] */
async function listMyProducts(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.listMyProducts(queryOf(req), authUserOf(res)));
}

/** GET /api/v1/products/mine/:id */
async function getMyProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.getMyProduct(idOf(req), authUserOf(res)));
}

/** PATCH /api/v1/products/:id — any of the create fields. */
async function updateMyProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.updateMyProduct(idOf(req), req.body, authUserOf(res)));
}

/** PATCH /api/v1/products/:id/archive */
async function archiveMyProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.archiveMyProduct(idOf(req), authUserOf(res)));
}

/** DELETE /api/v1/products/:id — own product (Seller) or any product (Admin). */
async function deleteProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.deleteProduct(idOf(req), authUserOf(res)));
}

/* ---------- Admin ---------- */

/** GET /api/v1/products/admin[?status=&q=&page=&limit=] */
async function listAllProducts(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.listAllProducts(queryOf(req)));
}

/** GET /api/v1/products/admin/:id */
async function getAnyProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.getAnyProduct(idOf(req)));
}

/** PATCH /api/v1/products/:id/status — Body: { status: "approved" | "rejected" | "archived", reason? } */
async function moderateProduct(req: Request, res: Response): Promise<void> {
    sendResult(res, await catalogService.moderateProduct(idOf(req), req.body, authUserOf(res)));
}

export default {
    listProducts,
    getHomeSections,
    getSellerProfile,
    getProductDetails,
    createProduct,
    listMyProducts,
    getMyProduct,
    updateMyProduct,
    archiveMyProduct,
    deleteProduct,
    listAllProducts,
    getAnyProduct,
    moderateProduct,
};
