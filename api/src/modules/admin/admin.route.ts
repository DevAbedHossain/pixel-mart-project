import { Router } from "express";
import { verifyAdmin, verifyToken } from "../identity/auth.guard.ts";
import adminController from "./admin.controller.ts";

/** Mounted at /api/v1/admin. Admins only. */
export const adminRouter = Router();

adminRouter.use(verifyToken, verifyAdmin);

adminRouter.get("/overview", adminController.getOverview);
adminRouter.get("/profile", adminController.getProfile);

adminRouter.get("/users", adminController.listUsers);
adminRouter.get("/users/:id", adminController.getUser);
adminRouter.patch("/users/:id/role", adminController.changeRole);
adminRouter.patch("/users/:id/status", adminController.changeStatus);

// Read-only: orders become paid only through verified SSLCommerz payments, never by hand.
adminRouter.get("/orders", adminController.listOrders);
adminRouter.get("/orders/:id", adminController.getOrder);

// Read-only: payment records are written by the SSLCommerz callbacks and validation API only.
adminRouter.get("/payments", adminController.listPayments);
adminRouter.get("/payments/:id", adminController.getPayment);

// Reviews: removing needs a moderation reason; the review is hidden, not deleted, so it can be restored.
adminRouter.get("/reviews", adminController.listReviews);
adminRouter.patch("/reviews/:id/remove", adminController.removeReview);
adminRouter.patch("/reviews/:id/restore", adminController.restoreReview);
