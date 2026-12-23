import { Router } from "express";
import { verifyBuyer, verifyToken } from "../identity/auth.guard.ts";
import purchaseController from "./purchase.controller.ts";

/** Mounted at /api/v1/purchases. A buyer only ever sees their own orders. */
export const purchaseRouter = Router();

// Signed download link: the token is the permission (5 minutes, one buyer, one product),
// so the browser can open it directly without the session cookie.
purchaseRouter.get("/files/:token", purchaseController.download);

purchaseRouter.use(verifyToken, verifyBuyer);

purchaseRouter.get("/summary", purchaseController.getSummary);
purchaseRouter.get("/library", purchaseController.getLibrary);
purchaseRouter.get("/owns/:productId", purchaseController.ownsProduct);
purchaseRouter.post("/library/:productId/download", purchaseController.createDownloadLink);
purchaseRouter.get("/", purchaseController.listOrders);
purchaseRouter.get("/:orderId", purchaseController.getOrder);
