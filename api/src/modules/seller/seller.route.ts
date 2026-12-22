import { Router } from "express";
import { verifyAdmin, verifyBuyer, verifyToken } from "../identity/auth.guard.ts";
import sellerController from "./seller.controller.ts";

/** Mounted at /api/v1/seller-applications. */
export const sellerRouter = Router();

// Any signed-in user can check their status (a new seller sees "approved").
sellerRouter.get("/me", verifyToken, sellerController.getMyApplication);

// Buyers apply. Seller features stay locked (verifySeller) until an admin approves.
sellerRouter.post("/", verifyToken, verifyBuyer, sellerController.apply);

// Admin: review applications. Approval changes the role to seller.
sellerRouter.get("/", verifyToken, verifyAdmin, sellerController.listApplications);
sellerRouter.patch("/:userId", verifyToken, verifyAdmin, sellerController.reviewApplication);
