import type { Request, Response } from "express";
import type { AuthUser } from "../identity/auth.guard.ts";
import adminService from "./admin.service.ts";
import type { OrdersPage, PaymentsPage, ReviewsPage, ServiceResult, UsersPage } from "./admin.model.ts";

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

/** GET /api/v1/admin/overview — platform totals, monthly revenue, registrations, categories, approval queue. */
async function getOverview(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.getOverview());
}

/** GET /api/v1/admin/profile — the signed-in admin's account and moderation activity. */
async function getProfile(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.getProfile(authUserOf(res)));
}

const authUserOf = (res: Response) => res.locals.authUser as AuthUser;
const idOf = (req: Request) => String(req.params.id);

/** GET /api/v1/admin/users?search=&role=&status=&page= — `meta` sits beside `data` like every paged list. */
async function listUsers(req: Request, res: Response): Promise<void> {
    const result: ServiceResult<UsersPage> = await adminService.listUsers(req.query as Record<string, unknown>);
    if (!result.ok) return sendResult(res, result);
    const { meta, ...data } = result.data;
    res.send({ success: true, data, meta });
}

/** GET /api/v1/admin/users/:id — View Details. */
async function getUser(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.getUser(idOf(req), authUserOf(res)));
}

/** PATCH /api/v1/admin/users/:id/role — Change Role. */
async function changeRole(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.changeRole(idOf(req), req.body, authUserOf(res)));
}

/** PATCH /api/v1/admin/users/:id/status — Block and Unblock. */
async function changeStatus(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.changeStatus(idOf(req), req.body, authUserOf(res)));
}

/** GET /api/v1/admin/orders?search=&status=&page= — `meta` sits beside `data`. */
async function listOrders(req: Request, res: Response): Promise<void> {
    const result: ServiceResult<OrdersPage> = await adminService.listOrders(req.query as Record<string, unknown>);
    if (!result.ok) return sendResult(res, result);
    const { meta, ...data } = result.data;
    res.send({ success: true, data, meta });
}

/** GET /api/v1/admin/orders/:id — order details and activity. */
async function getOrder(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.getOrder(idOf(req)));
}

/** GET /api/v1/admin/payments?search=&status=&page= — `meta` sits beside `data`. */
async function listPayments(req: Request, res: Response): Promise<void> {
    const result: ServiceResult<PaymentsPage> = await adminService.listPayments(req.query as Record<string, unknown>);
    if (!result.ok) return sendResult(res, result);
    const { meta, ...data } = result.data;
    res.send({ success: true, data, meta });
}

/** GET /api/v1/admin/payments/:id — validation details for support and auditing. */
async function getPayment(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.getPayment(idOf(req)));
}

/** GET /api/v1/admin/reviews?search=&status=&rating=&page= — `meta` sits beside `data`. */
async function listReviews(req: Request, res: Response): Promise<void> {
    const result: ServiceResult<ReviewsPage> = await adminService.listReviews(req.query as Record<string, unknown>);
    if (!result.ok) return sendResult(res, result);
    const { meta, ...data } = result.data;
    res.send({ success: true, data, meta });
}

/** PATCH /api/v1/admin/reviews/:id/remove — Body: { reason } */
async function removeReview(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.removeReview(idOf(req), req.body, authUserOf(res)));
}

/** PATCH /api/v1/admin/reviews/:id/restore */
async function restoreReview(req: Request, res: Response): Promise<void> {
    sendResult(res, await adminService.restoreReview(idOf(req)));
}

export default {
    listReviews,
    removeReview,
    restoreReview,
    getOverview,
    getProfile,
    listUsers,
    getUser,
    changeRole,
    changeStatus,
    listOrders,
    getOrder,
    listPayments,
    getPayment,
};
