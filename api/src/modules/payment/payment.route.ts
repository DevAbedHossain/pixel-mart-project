import { Router } from "express";
import { verifyBuyer, verifyToken } from "../identity/auth.guard.ts";
import paymentController from "./payment.controller.ts";

/** Mounted at /api/v1/payments (ORDER_AND_PAYMENT_FLOW.md). */
export const paymentRouter = Router();

// Buyer actions (brief: "Allow logged-in Buyers to add products to their cart and proceed to checkout").
paymentRouter.get("/preview", verifyToken, verifyBuyer, paymentController.preview);
paymentRouter.post("/checkout", verifyToken, verifyBuyer, paymentController.checkout);
paymentRouter.get("/orders/:orderId", verifyToken, verifyBuyer, paymentController.getOrder);

// SSLCommerz callbacks: no session cookie; every success is verified with the
// SSLCommerz validation API before anything changes (ADR-04, S-05, S-18).
paymentRouter.post("/success", paymentController.success);
paymentRouter.post("/fail", paymentController.failure);
paymentRouter.post("/cancel", paymentController.cancel);
paymentRouter.post("/ipn", paymentController.ipn);
