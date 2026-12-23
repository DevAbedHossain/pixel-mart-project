import { Router } from "express";
import { verifySeller, verifyToken } from "../identity/auth.guard.ts";
import salesController from "./sales.controller.ts";

/** Mounted at /api/v1/sales. A seller only ever sees sales of their own products. */
export const salesRouter = Router();

salesRouter.use(verifyToken, verifySeller);

salesRouter.get("/overview", salesController.getOverview);
salesRouter.get("/earnings", salesController.getEarnings);
salesRouter.get("/", salesController.listSales);
