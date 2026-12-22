import { Router } from "express";
import { verifyAdmin, verifyRole, verifySeller, verifyToken } from "../identity/auth.guard.ts";
import catalogController from "./catalog.controller.ts";

/** Mounted at /api/v1/products. */
export const catalogRouter = Router();

// Public: approved products only. Fixed paths come before /:slug so they are not read as slugs.
catalogRouter.get("/", catalogController.listProducts);
catalogRouter.get("/home", catalogController.getHomeSections);
catalogRouter.get("/sellers/:sellerId", catalogController.getSellerProfile);

// Seller: manage own products. New and resubmitted products wait for admin approval.
catalogRouter.get("/mine", verifyToken, verifySeller, catalogController.listMyProducts);
catalogRouter.get("/mine/:id", verifyToken, verifySeller, catalogController.getMyProduct);
catalogRouter.post("/", verifyToken, verifySeller, catalogController.createProduct);
catalogRouter.patch("/:id", verifyToken, verifySeller, catalogController.updateMyProduct);
catalogRouter.patch("/:id/archive", verifyToken, verifySeller, catalogController.archiveMyProduct);

// Admin: every product, any status. Sellers have no route that changes status.
catalogRouter.get("/admin", verifyToken, verifyAdmin, catalogController.listAllProducts);
catalogRouter.get("/admin/:id", verifyToken, verifyAdmin, catalogController.getAnyProduct);
catalogRouter.patch("/:id/status", verifyToken, verifyAdmin, catalogController.moderateProduct);

// Seller deletes own product; admin deletes any.
catalogRouter.delete("/:id", verifyToken, verifyRole("seller", "admin"), catalogController.deleteProduct);

// Public product details. Last, so /mine, /admin, /home are matched first.
catalogRouter.get("/:slug", catalogController.getProductDetails);
