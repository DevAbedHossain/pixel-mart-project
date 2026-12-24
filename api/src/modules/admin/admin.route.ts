import { Router } from "express";
import { verifyAdmin, verifyToken } from "../identity/auth.guard.ts";
import adminController from "./admin.controller.ts";

/** Mounted at /api/v1/admin. Admins only. */
export const adminRouter = Router();

adminRouter.use(verifyToken, verifyAdmin);

adminRouter.get("/overview", adminController.getOverview);
adminRouter.get("/profile", adminController.getProfile);
