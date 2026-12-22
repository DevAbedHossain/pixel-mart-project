import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import cartService from "./cart.service.ts";
import type { ServiceResult } from "./cart.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

/** Sends `{ success, data }` or the standard error envelope. */
function sendResult<T>(res: Response, result: ServiceResult<T>, status = 200): void {
    if (!result.ok) {
        res.status(result.status).send({
            success: false,
            error: { code: result.code, message: result.message, requestId: requestIdOf(res) },
        });
        return;
    }
    res.status(status).send({ success: true, data: result.data });
}

/** Set by verifyToken. */
const authUserOf = (res: Response) => res.locals.authUser as AuthUser;

/** GET /api/v1/cart — items plus { subtotal, discount, total } summary. */
async function getCart(req: Request, res: Response): Promise<void> {
    sendResult(res, await cartService.getCart(authUserOf(res)));
}

/** POST /api/v1/cart/items — Body: { productId } */
async function addItem(req: Request, res: Response): Promise<void> {
    sendResult(res, await cartService.addItem(req.body, authUserOf(res)), 201);
}

/** DELETE /api/v1/cart/items/:productId */
async function removeItem(req: Request, res: Response): Promise<void> {
    sendResult(res, await cartService.removeItem(String(req.params.productId), authUserOf(res)));
}

/** DELETE /api/v1/cart */
async function clearCart(req: Request, res: Response): Promise<void> {
    sendResult(res, await cartService.clearCart(authUserOf(res)));
}

export default {
    getCart,
    addItem,
    removeItem,
    clearCart,
};
