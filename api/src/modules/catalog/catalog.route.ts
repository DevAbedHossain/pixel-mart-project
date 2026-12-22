import { Router } from "express";
import catalogController from "./catalog.controller.ts";

/** Mounted at /api/v1/products. Catalog reads are public (EP-16, FR-P04). */
export const catalogRouter = Router();

catalogRouter.get("/", catalogController.listProducts);
