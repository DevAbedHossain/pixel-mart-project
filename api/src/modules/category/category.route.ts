import { Router } from "express";
import { verifyAdmin, verifyToken } from "../identity/auth.guard.ts";
import categoryController from "./category.controller.ts";

/** Mounted at /api/v1/categories. */
export const categoryRouter = Router();

// Public: active categories for the product form dropdown and catalog filter.
categoryRouter.get("/", categoryController.listActive);

// Admin: manage categories. Deactivate instead of delete (isActive: false).
categoryRouter.get("/all", verifyToken, verifyAdmin, categoryController.listAll);
categoryRouter.post("/", verifyToken, verifyAdmin, categoryController.create);
categoryRouter.patch("/:id", verifyToken, verifyAdmin, categoryController.update);
