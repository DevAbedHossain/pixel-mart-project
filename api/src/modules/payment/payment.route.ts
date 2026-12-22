import { Router } from "express";
import { requireRole } from "../identity/auth.guard.ts";
import paymentController from "./payment.controller.ts";

/** Mounted at /api/v1/payments (ORDER_AND_PAYMENT_FLOW.md). */
export const paymentRouter = Router();

// Buyer actions. Whether sellers and admins may also buy is open (D-14).
paymentRouter.post("/checkout", requireRole("buyer"), paymentController.checkout);
paymentRouter.get("/orders/:orderId", requireRole("buyer"), paymentController.getOrder);

// SSLCommerz callbacks: no session cookie; every success is verified with the
// SSLCommerz validation API before anything changes (ADR-04, S-05, S-18).
paymentRouter.post("/success", paymentController.success);
paymentRouter.post("/fail", paymentController.failure);
paymentRouter.post("/cancel", paymentController.cancel);
paymentRouter.post("/ipn", paymentController.ipn);
