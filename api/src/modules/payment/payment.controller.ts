import type { Request, Response } from "express";
import { env } from "../../config/env.ts";
import type { AuthUser } from "../identity/auth.guard.ts";
import paymentService from "./payment.service.ts";
import type { CallbackOutcome, ServiceError } from "./payment.model.ts";

function requestIdOf(res: Response): string {
    return typeof res.locals?.requestId === "string" ? res.locals.requestId : "req_unknown";
}

function authUserOf(res: Response): AuthUser {
    // Set by requireRole; these handlers are only reachable behind it.
    return res.locals.authUser as AuthUser;
}

/** Sends the standard error envelope (API_STANDARDS.md §3). */
function sendError(res: Response, error: ServiceError): void {
    res.status(error.status).send({
        success: false,
        error: {
            code: error.code,
            message: error.message,
            ...(error.details ? { details: error.details } : {}),
            requestId: requestIdOf(res),
        },
    });
}

/**
 * Sends the browser to the page that matches the order's real status, which
 * may differ from the callback (e.g. a late success after a fail).
 * Paid → /payment/success, failed → /payment/failed, cancelled → /payment/cancelled,
 * anything else (still confirming, unknown order) → /checkout/result.
 */
function redirectToResult(res: Response, outcome: CallbackOutcome): void {
    const path =
        outcome.status === "paid"
            ? "/payment/success"
            : outcome.status === "failed"
              ? "/payment/failed"
              : outcome.status === "cancelled"
                ? "/payment/cancelled"
                : "/checkout/result";
    const url = new URL(path, env.client_origin);
    if (outcome.orderId) url.searchParams.set("orderId", outcome.orderId);
    res.redirect(303, url.toString());
}

/** GET /api/v1/payments/preview?productIds=a,b — order summary; no productIds = the whole cart. */
async function preview(req: Request, res: Response): Promise<void> {
    const result = await paymentService.preview(req.query as Record<string, unknown>, authUserOf(res));

    if (!result.ok) {
        sendError(res, result);
        return;
    }

    res.send({ success: true, data: result.data });
}

/** POST /api/v1/payments/checkout  body: { productIds, billing }  header: Idempotency-Key */
async function checkout(req: Request, res: Response): Promise<void> {
    const result = await paymentService.checkout(req.body, req.header("Idempotency-Key"), authUserOf(res));

    if (!result.ok) {
        sendError(res, result);
        return;
    }

    res.status(201).send({ success: true, data: result.data });
}

/** GET /api/v1/payments/orders/:orderId — status for the payment result page. */
async function getOrder(req: Request, res: Response): Promise<void> {
    const result = await paymentService.getOrder(String(req.params.orderId), authUserOf(res));

    if (!result.ok) {
        sendError(res, result);
        return;
    }

    res.send({ success: true, data: result.data });
}

/** POST /api/v1/payments/success — SSLCommerz browser callback. */
async function success(req: Request, res: Response): Promise<void> {
    redirectToResult(res, await paymentService.confirmPayment(req.body, "success"));
}

/** POST /api/v1/payments/fail — SSLCommerz browser callback. */
async function failure(req: Request, res: Response): Promise<void> {
    redirectToResult(res, await paymentService.closePayment(req.body, "failed"));
}

/** POST /api/v1/payments/cancel — SSLCommerz browser callback. */
async function cancel(req: Request, res: Response): Promise<void> {
    redirectToResult(res, await paymentService.closePayment(req.body, "cancelled"));
}

/** POST /api/v1/payments/ipn — SSLCommerz server-to-server notification. Always 200 so it isn't retried forever. */
async function ipn(req: Request, res: Response): Promise<void> {
    await paymentService.confirmPayment(req.body, "ipn");
    res.status(200).send({ received: true });
}

export default {
    preview,
    checkout,
    getOrder,
    success,
    failure,
    cancel,
    ipn,
};
