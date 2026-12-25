import { Router } from "express";
import { verifyToken } from "../identity/auth.guard.ts";
import assistantController from "./assistant.controller.ts";

/** Mounted at /api/v1/assistant. */
export const assistantRouter = Router();

// AI product recommendations for any signed-in user (buyer, seller or admin) in the dashboard.
// Gemini is called from here only; the API key never reaches the browser.
assistantRouter.post("/chat", verifyToken, assistantController.chat);
