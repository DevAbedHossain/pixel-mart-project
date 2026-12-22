import { Router } from "express";
import { verifyBuyer, verifyToken } from "../identity/auth.guard.ts";
import cartController from "./cart.controller.ts";

/** Mounted at /api/v1/cart. Buyers only. */
export const cartRouter = Router();

cartRouter.use(verifyToken, verifyBuyer);

cartRouter.get("/", cartController.getCart);
cartRouter.post("/items", cartController.addItem);
cartRouter.delete("/items/:productId", cartController.removeItem);
cartRouter.delete("/", cartController.clearCart);
